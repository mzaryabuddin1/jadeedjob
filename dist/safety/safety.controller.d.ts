import { REPORT_TARGET_TYPES } from './entities/content-report.entity';
import { SafetyService } from './safety.service';
export declare class SafetyController {
    private readonly safety;
    constructor(safety: SafetyService);
    reasons(): {
        data: readonly [{
            readonly key: "spam";
            readonly label: "Spam";
            readonly description: "Unwanted or repetitive content.";
        }, {
            readonly key: "harassment";
            readonly label: "Harassment or bullying";
            readonly description: "Targeting or intimidating a person.";
        }, {
            readonly key: "hate";
            readonly label: "Hate speech";
            readonly description: "Attacking people for who they are.";
        }, {
            readonly key: "violence";
            readonly label: "Violence or threats";
            readonly description: "Threats, graphic violence, or dangerous acts.";
        }, {
            readonly key: "nudity";
            readonly label: "Nudity or sexual content";
            readonly description: "Sexual or explicit material.";
        }, {
            readonly key: "scam";
            readonly label: "Scam or fraud";
            readonly description: "Fake jobs, payments, or misleading offers.";
        }, {
            readonly key: "impersonation";
            readonly label: "Impersonation";
            readonly description: "Pretending to be someone else or another business.";
        }, {
            readonly key: "misinformation";
            readonly label: "False information";
            readonly description: "Knowingly false or misleading claims.";
        }, {
            readonly key: "other";
            readonly label: "Something else";
            readonly description: "A reason that is not listed. Add details if you can.";
        }];
    };
    report(body: {
        targetType: (typeof REPORT_TARGET_TYPES)[number];
        targetId: number;
        reason: string;
        details?: string | null;
    }, req: any): Promise<{
        duplicate: boolean;
        id: number;
        targetType: "profile" | "page" | "comment" | "job" | "post" | "reel" | "chat_message";
        targetId: number;
        reason: string;
        details: string;
        status: "open" | "reviewed";
        createdAt: Date;
    }>;
    list(req: any): Promise<{
        users: {
            id: number;
            targetType: "user";
            name: string;
            username: string;
            profile_photo: string;
            blockedAt: Date;
        }[];
        pages: {
            id: number;
            targetType: "page";
            page_name: string;
            username: string;
            page_logo: string;
            is_verified: boolean;
            blockedAt: Date;
        }[];
    }>;
    blockUser(id: number, req: any): Promise<{
        blocked: boolean;
        targetType: import("./entities/profile-block.entity").BlockTargetType;
        targetId: number;
    }>;
    unblockUser(id: number, req: any): Promise<{
        blocked: boolean;
        targetType: import("./entities/profile-block.entity").BlockTargetType;
        targetId: number;
    }>;
    blockPage(id: number, req: any): Promise<{
        blocked: boolean;
        targetType: import("./entities/profile-block.entity").BlockTargetType;
        targetId: number;
    }>;
    unblockPage(id: number, req: any): Promise<{
        blocked: boolean;
        targetType: import("./entities/profile-block.entity").BlockTargetType;
        targetId: number;
    }>;
}
