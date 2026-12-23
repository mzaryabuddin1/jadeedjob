import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ChatAttachment } from './entities/chat-attachment.entity';
import { ConversationsService } from './conversations.service';
export declare const CHAT_ATTACHMENT_MAX_BYTES: number;
export declare class ChatAttachmentsService implements OnModuleInit, OnModuleDestroy {
    private readonly repo;
    private readonly conversations;
    private readonly logger;
    private timer;
    constructor(repo: Repository<ChatAttachment>, conversations: ConversationsService);
    fileUrl(id: number): string;
    view(row: ChatAttachment): {
        id: number;
        originalName: string;
        mimeType: string;
        size: number;
        filePath: string;
        fileUrl: string;
    };
    upload(userId: number, file?: Express.Multer.File): Promise<{
        id: number;
        originalName: string;
        mimeType: string;
        size: number;
        filePath: string;
        fileUrl: string;
    }>;
    claim(userId: number, attachmentId: number, conversationId: number): Promise<ChatAttachment>;
    bindMessage(attachmentId: number, messageId: number): Promise<void>;
    file(userId: number, id: number): Promise<{
        stream: import("fs").ReadStream;
        mimeType: string;
        originalName: string;
    }>;
    onModuleInit(): void;
    onModuleDestroy(): void;
    cleanup(): Promise<void>;
}
