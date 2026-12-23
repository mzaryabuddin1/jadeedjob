export type TicketStatus = 'open' | 'pending' | 'closed';
export declare class SupportTicket {
    id: number;
    userId: number;
    subject: string;
    status: TicketStatus;
    createdAt: Date;
    updatedAt: Date;
}
