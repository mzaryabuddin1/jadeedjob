export declare const REPORT_TARGET_TYPES: readonly ["job", "profile", "page", "post", "reel", "comment", "chat_message"];
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];
export declare class ContentReport {
    id: number;
    reporterId: number;
    targetType: ReportTargetType;
    targetId: number;
    reason: string;
    details: string | null;
    status: 'open' | 'reviewed';
    createdAt: Date;
}
