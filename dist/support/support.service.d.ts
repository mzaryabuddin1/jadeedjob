import { Repository } from 'typeorm';
import { ContactMessage } from './entities/contact-message.entity';
import { SupportAttachment } from './entities/support-attachment.entity';
import { SupportMessage } from './entities/support-message.entity';
import { SupportTicket } from './entities/support-ticket.entity';
export declare class SupportService {
    private readonly tickets;
    private readonly messages;
    private readonly attachments;
    private readonly contacts;
    constructor(tickets: Repository<SupportTicket>, messages: Repository<SupportMessage>, attachments: Repository<SupportAttachment>, contacts: Repository<ContactMessage>);
    contactInfo(): {
        email: string;
        phone: string;
        whatsapp: string;
        hours: string;
    };
    createContact(data: {
        userId?: number;
        name: string;
        email: string;
        phone?: string;
        message: string;
    }): Promise<{
        id: number;
        message: string;
    }>;
    private ticketView;
    createTicket(userId: number, subject: string, message: string): Promise<{
        messages: {
            id: number;
            author: "user" | "support";
            body: string;
            createdAt: Date;
        }[];
        attachments: {
            id: number;
            originalName: string;
            mimeType: string;
            size: number;
            createdAt: Date;
            filePath: string;
        }[];
        id: number;
        subject: string;
        status: import("./entities/support-ticket.entity").TicketStatus;
        createdAt: Date;
        updatedAt: Date;
    }>;
    listTickets(userId: number): Promise<{
        data: {
            id: number;
            subject: string;
            status: import("./entities/support-ticket.entity").TicketStatus;
            createdAt: Date;
            updatedAt: Date;
        }[];
    }>;
    private ownTicket;
    getTicket(userId: number, id: number): Promise<{
        messages: {
            id: number;
            author: "user" | "support";
            body: string;
            createdAt: Date;
        }[];
        attachments: {
            id: number;
            originalName: string;
            mimeType: string;
            size: number;
            createdAt: Date;
            filePath: string;
        }[];
        id: number;
        subject: string;
        status: import("./entities/support-ticket.entity").TicketStatus;
        createdAt: Date;
        updatedAt: Date;
    }>;
    listMessages(userId: number, ticketId: number): Promise<{
        data: {
            id: number;
            author: "user" | "support";
            body: string;
            createdAt: Date;
        }[];
    }>;
    addMessage(userId: number, ticketId: number, body: string): Promise<{
        id: number;
        author: "user" | "support";
        body: string;
        createdAt: Date;
    }>;
    private attachmentView;
    addAttachment(userId: number, ticketId: number, file: Express.Multer.File): Promise<{
        id: number;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        filePath: string;
    }>;
    attachmentFile(userId: number, ticketId: number, attachmentId: number): Promise<{
        stream: import("fs").ReadStream;
        mimeType: string;
        originalName: string;
    }>;
}
