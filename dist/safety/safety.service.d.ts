import { Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { Page } from 'src/pages/entities/page.entity';
import { Job } from 'src/job/entities/job.entity';
import { Post } from 'src/posts/entities/post.entity';
import { PostComment } from 'src/posts/entities/post-engagement.entities';
import { Conversation } from 'src/chat/entities/conversation.entity';
import { ConversationMember } from 'src/chat/entities/conversation-member.entity';
import { ConversationMessage } from 'src/chat/entities/conversation-message.entity';
import { UserBlock } from 'src/chat/entities/user-block.entity';
import { FollowService } from 'src/follow/follow.service';
import { ProfileBlock, BlockTargetType } from './entities/profile-block.entity';
import { ContentReport, ReportTargetType } from './entities/content-report.entity';
export declare class SafetyService {
    private readonly blocks;
    private readonly reports;
    private readonly chatBlocks;
    private readonly users;
    private readonly pages;
    private readonly jobs;
    private readonly posts;
    private readonly comments;
    private readonly messages;
    private readonly conversations;
    private readonly members;
    private readonly follow;
    constructor(blocks: Repository<ProfileBlock>, reports: Repository<ContentReport>, chatBlocks: Repository<UserBlock>, users: Repository<User>, pages: Repository<Page>, jobs: Repository<Job>, posts: Repository<Post>, comments: Repository<PostComment>, messages: Repository<ConversationMessage>, conversations: Repository<Conversation>, members: Repository<ConversationMember>, follow: FollowService);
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
    listBlocks(userId: number): Promise<{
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
    block(userId: number, targetType: BlockTargetType, targetId: number): Promise<{
        blocked: boolean;
        targetType: BlockTargetType;
        targetId: number;
    }>;
    unblock(userId: number, targetType: BlockTargetType, targetId: number): Promise<{
        blocked: boolean;
        targetType: BlockTargetType;
        targetId: number;
    }>;
    isBlocked(blockerId: number, targetType: BlockTargetType, targetId: number): Promise<boolean>;
    userBlockedEitherWay(a: number, b: number): Promise<boolean>;
    report(reporterId: number, targetType: ReportTargetType, targetId: number, reason: string, details?: string): Promise<{
        duplicate: boolean;
        id: number;
        targetType: "profile" | "page" | "comment" | "job" | "post" | "reel" | "chat_message";
        targetId: number;
        reason: string;
        details: string;
        status: "open" | "reviewed";
        createdAt: Date;
    }>;
    private reportView;
    private assertBlockTarget;
    private assertReportTarget;
}
