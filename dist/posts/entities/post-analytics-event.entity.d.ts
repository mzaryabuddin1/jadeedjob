export declare class PostAnalyticsEvent {
    id: number;
    userId: number;
    eventId: string;
    postId: number;
    type: 'impression' | 'view';
    createdAt: Date;
}
