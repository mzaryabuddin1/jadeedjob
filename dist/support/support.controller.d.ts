import { StreamableFile } from '@nestjs/common';
import { SupportService } from './support.service';
export declare class SupportController {
    private readonly support;
    constructor(support: SupportService);
    contactInfo(): {
        email: string;
        phone: string;
        whatsapp: string;
        hours: string;
    };
    contactMessage(req: any, body: any): Promise<{
        id: number;
        message: string;
    }>;
    list(req: any): Promise<{
        data: {
            id: number;
            subject: string;
            status: import("./entities/support-ticket.entity").TicketStatus;
            createdAt: Date;
            updatedAt: Date;
        }[];
    }>;
    create(req: any, body: {
        subject?: string;
        message?: string;
    }): Promise<{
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
    get(id: number, req: any): Promise<{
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
    messages(id: number, req: any): Promise<{
        data: {
            id: number;
            author: "user" | "support";
            body: string;
            createdAt: Date;
        }[];
    }>;
    reply(id: number, body: {
        message?: string;
    }, req: any): Promise<{
        id: number;
        author: "user" | "support";
        body: string;
        createdAt: Date;
    }>;
    attach(id: number, file: Express.Multer.File, req: any): Promise<{
        id: number;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        filePath: string;
    }>;
    attachmentFile(id: number, attachmentId: number, req: any): Promise<StreamableFile>;
}
