export declare class SupportMessage {
    id: number;
    ticketId: number;
    userId: number;
    author: 'user' | 'support';
    body: string;
    createdAt: Date;
}
