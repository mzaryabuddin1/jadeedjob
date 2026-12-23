import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createReadStream, promises as fs } from 'fs';
import { join } from 'path';
import { Repository } from 'typeorm';
import { assertPrivateUpload, ensurePrivateDir } from 'src/common/private-file';
import { ContactMessage } from './entities/contact-message.entity';
import { SupportAttachment } from './entities/support-attachment.entity';
import { SupportMessage } from './entities/support-message.entity';
import { SupportTicket } from './entities/support-ticket.entity';

@Injectable()
export class SupportService {
  constructor(
    @InjectRepository(SupportTicket)
    private readonly tickets: Repository<SupportTicket>,
    @InjectRepository(SupportMessage)
    private readonly messages: Repository<SupportMessage>,
    @InjectRepository(SupportAttachment)
    private readonly attachments: Repository<SupportAttachment>,
    @InjectRepository(ContactMessage)
    private readonly contacts: Repository<ContactMessage>,
  ) {}

  contactInfo() {
    return {
      email: process.env.SUPPORT_EMAIL || null,
      phone: process.env.SUPPORT_PHONE || null,
      whatsapp: process.env.SUPPORT_WHATSAPP || null,
      hours: process.env.SUPPORT_HOURS || null,
    };
  }

  async createContact(data: {
    userId?: number;
    name: string;
    email: string;
    phone?: string;
    message: string;
  }) {
    const saved = await this.contacts.save(
      this.contacts.create({
        userId: data.userId ?? null,
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone?.trim() || null,
        message: data.message.trim(),
      }),
    );
    return { id: saved.id, message: 'Message received' };
  }

  private ticketView(ticket: SupportTicket) {
    return {
      id: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
    };
  }

  async createTicket(userId: number, subject: string, message: string) {
    const ticket = await this.tickets.save(
      this.tickets.create({
        userId,
        subject: subject.trim(),
        status: 'open',
      }),
    );
    await this.messages.save(
      this.messages.create({
        ticketId: ticket.id,
        userId,
        author: 'user',
        body: message.trim(),
      }),
    );
    return this.getTicket(userId, ticket.id);
  }

  async listTickets(userId: number) {
    const rows = await this.tickets.find({
      where: { userId },
      order: { id: 'DESC' },
    });
    return { data: rows.map((row) => this.ticketView(row)) };
  }

  private async ownTicket(userId: number, id: number) {
    const ticket = await this.tickets.findOne({ where: { id, userId } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  async getTicket(userId: number, id: number) {
    const ticket = await this.ownTicket(userId, id);
    const [messages, attachments] = await Promise.all([
      this.messages.find({ where: { ticketId: id }, order: { id: 'ASC' } }),
      this.attachments.find({ where: { ticketId: id }, order: { id: 'ASC' } }),
    ]);
    return {
      ...this.ticketView(ticket),
      messages: messages.map((row) => ({
        id: row.id,
        author: row.author,
        body: row.body,
        createdAt: row.createdAt,
      })),
      attachments: attachments.map((row) => this.attachmentView(row)),
    };
  }

  async listMessages(userId: number, ticketId: number) {
    await this.ownTicket(userId, ticketId);
    const rows = await this.messages.find({
      where: { ticketId },
      order: { id: 'ASC' },
    });
    return {
      data: rows.map((row) => ({
        id: row.id,
        author: row.author,
        body: row.body,
        createdAt: row.createdAt,
      })),
    };
  }

  async addMessage(userId: number, ticketId: number, body: string) {
    const ticket = await this.ownTicket(userId, ticketId);
    if (ticket.status === 'closed') {
      throw new BadRequestException('This ticket is closed');
    }
    const saved = await this.messages.save(
      this.messages.create({
        ticketId,
        userId,
        author: 'user',
        body: body.trim(),
      }),
    );
    ticket.status = 'open';
    await this.tickets.save(ticket);
    return {
      id: saved.id,
      author: saved.author,
      body: saved.body,
      createdAt: saved.createdAt,
    };
  }

  private attachmentView(row: SupportAttachment) {
    return {
      id: row.id,
      originalName: row.originalName,
      mimeType: row.mimeType,
      size: row.size,
      createdAt: row.createdAt,
      filePath: `/support/tickets/${row.ticketId}/attachments/${row.id}/file`,
    };
  }

  async addAttachment(
    userId: number,
    ticketId: number,
    file: Express.Multer.File,
  ) {
    const ticket = await this.ownTicket(userId, ticketId);
    if (ticket.status === 'closed') {
      throw new BadRequestException('This ticket is closed');
    }
    const meta = assertPrivateUpload(file);
    const dir = ensurePrivateDir('support');
    await fs.writeFile(join(dir, meta.storedName), file.buffer);
    const saved = await this.attachments.save(
      this.attachments.create({ ticketId, userId, ...meta }),
    );
    return this.attachmentView(saved);
  }

  async attachmentFile(userId: number, ticketId: number, attachmentId: number) {
    await this.ownTicket(userId, ticketId);
    const row = await this.attachments.findOne({
      where: { id: attachmentId, ticketId, userId },
    });
    if (!row) throw new NotFoundException('Attachment not found');
    return {
      stream: createReadStream(join(ensurePrivateDir('support'), row.storedName)),
      mimeType: row.mimeType,
      originalName: row.originalName,
    };
  }
}
