export declare class ChatAttachment {
    id: number;
    userId: number;
    conversationId: number | null;
    messageId: number | null;
    storedName: string;
    originalName: string;
    mimeType: string;
    size: number;
    createdAt: Date;
}
