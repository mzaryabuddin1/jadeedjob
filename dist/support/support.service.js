"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const fs_1 = require("fs");
const path_1 = require("path");
const typeorm_2 = require("typeorm");
const private_file_1 = require("../common/private-file");
const contact_message_entity_1 = require("./entities/contact-message.entity");
const support_attachment_entity_1 = require("./entities/support-attachment.entity");
const support_message_entity_1 = require("./entities/support-message.entity");
const support_ticket_entity_1 = require("./entities/support-ticket.entity");
let SupportService = class SupportService {
    constructor(tickets, messages, attachments, contacts) {
        this.tickets = tickets;
        this.messages = messages;
        this.attachments = attachments;
        this.contacts = contacts;
    }
    contactInfo() {
        return {
            email: process.env.SUPPORT_EMAIL || null,
            phone: process.env.SUPPORT_PHONE || null,
            whatsapp: process.env.SUPPORT_WHATSAPP || null,
            hours: process.env.SUPPORT_HOURS || null,
        };
    }
    async createContact(data) {
        const saved = await this.contacts.save(this.contacts.create({
            userId: data.userId ?? null,
            name: data.name.trim(),
            email: data.email.trim().toLowerCase(),
            phone: data.phone?.trim() || null,
            message: data.message.trim(),
        }));
        return { id: saved.id, message: 'Message received' };
    }
    ticketView(ticket) {
        return {
            id: ticket.id,
            subject: ticket.subject,
            status: ticket.status,
            createdAt: ticket.createdAt,
            updatedAt: ticket.updatedAt,
        };
    }
    async createTicket(userId, subject, message) {
        const ticket = await this.tickets.save(this.tickets.create({
            userId,
            subject: subject.trim(),
            status: 'open',
        }));
        await this.messages.save(this.messages.create({
            ticketId: ticket.id,
            userId,
            author: 'user',
            body: message.trim(),
        }));
        return this.getTicket(userId, ticket.id);
    }
    async listTickets(userId) {
        const rows = await this.tickets.find({
            where: { userId },
            order: { id: 'DESC' },
        });
        return { data: rows.map((row) => this.ticketView(row)) };
    }
    async ownTicket(userId, id) {
        const ticket = await this.tickets.findOne({ where: { id, userId } });
        if (!ticket)
            throw new common_1.NotFoundException('Ticket not found');
        return ticket;
    }
    async getTicket(userId, id) {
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
    async listMessages(userId, ticketId) {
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
    async addMessage(userId, ticketId, body) {
        const ticket = await this.ownTicket(userId, ticketId);
        if (ticket.status === 'closed') {
            throw new common_1.BadRequestException('This ticket is closed');
        }
        const saved = await this.messages.save(this.messages.create({
            ticketId,
            userId,
            author: 'user',
            body: body.trim(),
        }));
        ticket.status = 'open';
        await this.tickets.save(ticket);
        return {
            id: saved.id,
            author: saved.author,
            body: saved.body,
            createdAt: saved.createdAt,
        };
    }
    attachmentView(row) {
        return {
            id: row.id,
            originalName: row.originalName,
            mimeType: row.mimeType,
            size: row.size,
            createdAt: row.createdAt,
            filePath: `/support/tickets/${row.ticketId}/attachments/${row.id}/file`,
        };
    }
    async addAttachment(userId, ticketId, file) {
        const ticket = await this.ownTicket(userId, ticketId);
        if (ticket.status === 'closed') {
            throw new common_1.BadRequestException('This ticket is closed');
        }
        const meta = (0, private_file_1.assertPrivateUpload)(file);
        const dir = (0, private_file_1.ensurePrivateDir)('support');
        await fs_1.promises.writeFile((0, path_1.join)(dir, meta.storedName), file.buffer);
        const saved = await this.attachments.save(this.attachments.create({ ticketId, userId, ...meta }));
        return this.attachmentView(saved);
    }
    async attachmentFile(userId, ticketId, attachmentId) {
        await this.ownTicket(userId, ticketId);
        const row = await this.attachments.findOne({
            where: { id: attachmentId, ticketId, userId },
        });
        if (!row)
            throw new common_1.NotFoundException('Attachment not found');
        return {
            stream: (0, fs_1.createReadStream)((0, path_1.join)((0, private_file_1.ensurePrivateDir)('support'), row.storedName)),
            mimeType: row.mimeType,
            originalName: row.originalName,
        };
    }
};
exports.SupportService = SupportService;
exports.SupportService = SupportService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(support_ticket_entity_1.SupportTicket)),
    __param(1, (0, typeorm_1.InjectRepository)(support_message_entity_1.SupportMessage)),
    __param(2, (0, typeorm_1.InjectRepository)(support_attachment_entity_1.SupportAttachment)),
    __param(3, (0, typeorm_1.InjectRepository)(contact_message_entity_1.ContactMessage)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], SupportService);
//# sourceMappingURL=support.service.js.map