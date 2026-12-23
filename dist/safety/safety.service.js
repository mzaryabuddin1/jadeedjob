"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafetyService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("../users/entities/user.entity");
const page_entity_1 = require("../pages/entities/page.entity");
const job_entity_1 = require("../job/entities/job.entity");
const post_entity_1 = require("../posts/entities/post.entity");
const post_engagement_entities_1 = require("../posts/entities/post-engagement.entities");
const conversation_entity_1 = require("../chat/entities/conversation.entity");
const conversation_member_entity_1 = require("../chat/entities/conversation-member.entity");
const conversation_message_entity_1 = require("../chat/entities/conversation-message.entity");
const user_block_entity_1 = require("../chat/entities/user-block.entity");
const follow_service_1 = require("../follow/follow.service");
const profile_block_entity_1 = require("./entities/profile-block.entity");
const content_report_entity_1 = require("./entities/content-report.entity");
const report_reasons_1 = require("./report-reasons");
let SafetyService = class SafetyService {
    constructor(blocks, reports, chatBlocks, users, pages, jobs, posts, comments, messages, conversations, members, follow) {
        this.blocks = blocks;
        this.reports = reports;
        this.chatBlocks = chatBlocks;
        this.users = users;
        this.pages = pages;
        this.jobs = jobs;
        this.posts = posts;
        this.comments = comments;
        this.messages = messages;
        this.conversations = conversations;
        this.members = members;
        this.follow = follow;
    }
    reasons() {
        return { data: report_reasons_1.REPORT_REASONS };
    }
    async listBlocks(userId) {
        const rows = await this.blocks.find({
            where: { blockerId: userId },
            order: { id: 'DESC' },
        });
        const userIds = rows
            .filter((row) => row.targetType === 'user')
            .map((row) => row.targetId);
        const pageIds = rows
            .filter((row) => row.targetType === 'page')
            .map((row) => row.targetId);
        const users = userIds.length
            ? await this.users.find({ where: { id: (0, typeorm_2.In)(userIds) } })
            : [];
        const pages = pageIds.length
            ? await this.pages.find({ where: { id: (0, typeorm_2.In)(pageIds) } })
            : [];
        const userById = new Map(users.map((user) => [user.id, user]));
        const pageById = new Map(pages.map((page) => [page.id, page]));
        return {
            users: rows
                .filter((row) => row.targetType === 'user')
                .map((row) => {
                const user = userById.get(row.targetId);
                return {
                    id: row.targetId,
                    targetType: 'user',
                    name: user ? (0, follow_service_1.fullName)(user) : null,
                    username: user?.username ?? null,
                    profile_photo: user?.profile_photo ?? null,
                    blockedAt: row.createdAt,
                };
            }),
            pages: rows
                .filter((row) => row.targetType === 'page')
                .map((row) => {
                const page = pageById.get(row.targetId);
                return {
                    id: row.targetId,
                    targetType: 'page',
                    page_name: page?.page_name ?? null,
                    username: page?.username ?? null,
                    page_logo: page?.page_logo ?? null,
                    is_verified: page?.is_verified ?? false,
                    blockedAt: row.createdAt,
                };
            }),
        };
    }
    async block(userId, targetType, targetId) {
        await this.assertBlockTarget(userId, targetType, targetId);
        await this.blocks
            .createQueryBuilder()
            .insert()
            .into(profile_block_entity_1.ProfileBlock)
            .values({ blockerId: userId, targetType, targetId })
            .orIgnore()
            .execute();
        if (targetType === 'user') {
            await this.chatBlocks
                .createQueryBuilder()
                .insert()
                .into(user_block_entity_1.UserBlock)
                .values({ blockerId: userId, blockedId: targetId })
                .orIgnore()
                .execute();
            if (await this.follow.isFollowing(userId, 'user', targetId)) {
                await this.follow.unfollow(userId, 'user', targetId);
            }
        }
        else if (await this.follow.isFollowing(userId, 'page', targetId)) {
            await this.follow.unfollow(userId, 'page', targetId);
        }
        return { blocked: true, targetType, targetId };
    }
    async unblock(userId, targetType, targetId) {
        await this.blocks.delete({ blockerId: userId, targetType, targetId });
        if (targetType === 'user') {
            await this.chatBlocks.delete({ blockerId: userId, blockedId: targetId });
        }
        return { blocked: false, targetType, targetId };
    }
    async isBlocked(blockerId, targetType, targetId) {
        return this.blocks.exist({
            where: { blockerId, targetType, targetId },
        });
    }
    async userBlockedEitherWay(a, b) {
        return this.blocks.exist({
            where: [
                { blockerId: a, targetType: 'user', targetId: b },
                { blockerId: b, targetType: 'user', targetId: a },
            ],
        });
    }
    async report(reporterId, targetType, targetId, reason, details) {
        if (!report_reasons_1.REPORT_REASON_KEYS.includes(reason)) {
            throw new common_1.BadRequestException('Unknown report reason');
        }
        await this.assertReportTarget(reporterId, targetType, targetId);
        const note = details?.trim() ? details.trim().slice(0, 1000) : null;
        const existing = await this.reports.findOne({
            where: { reporterId, targetType, targetId },
        });
        if (existing) {
            return { ...this.reportView(existing), duplicate: true };
        }
        const saved = await this.reports.save(this.reports.create({
            reporterId,
            targetType,
            targetId,
            reason,
            details: note,
            status: 'open',
        }));
        return { ...this.reportView(saved), duplicate: false };
    }
    reportView(row) {
        return {
            id: row.id,
            targetType: row.targetType,
            targetId: row.targetId,
            reason: row.reason,
            details: row.details,
            status: row.status,
            createdAt: row.createdAt,
        };
    }
    async assertBlockTarget(userId, targetType, targetId) {
        if (targetType === 'user') {
            if (targetId === userId) {
                throw new common_1.BadRequestException('You cannot block yourself');
            }
            const user = await this.users.findOne({
                where: { id: targetId },
                select: ['id', 'isBanned', 'deletionRequestedAt'],
            });
            if (!user || user.isBanned || user.deletionRequestedAt) {
                throw new common_1.NotFoundException('User not found');
            }
            return;
        }
        const page = await this.pages.findOne({
            where: { id: targetId },
            select: ['id', 'ownerId'],
        });
        if (!page)
            throw new common_1.NotFoundException('Page not found');
        if (page.ownerId === userId) {
            throw new common_1.BadRequestException('You cannot block your own page');
        }
    }
    async assertReportTarget(reporterId, targetType, targetId) {
        if (targetType === 'profile') {
            if (targetId === reporterId) {
                throw new common_1.BadRequestException('You cannot report yourself');
            }
            if (!(await this.users.exist({ where: { id: targetId } }))) {
                throw new common_1.NotFoundException('Profile not found');
            }
            return;
        }
        if (targetType === 'page') {
            const page = await this.pages.findOne({
                where: { id: targetId },
                select: ['id', 'ownerId'],
            });
            if (!page)
                throw new common_1.NotFoundException('Page not found');
            if (page.ownerId === reporterId) {
                throw new common_1.BadRequestException('You cannot report your own page');
            }
            return;
        }
        if (targetType === 'job') {
            const job = await this.jobs.findOne({
                where: { id: targetId },
                select: ['id', 'createdBy'],
            });
            if (!job)
                throw new common_1.NotFoundException('Job not found');
            if (job.createdBy === reporterId) {
                throw new common_1.BadRequestException('You cannot report your own job');
            }
            return;
        }
        if (targetType === 'post' || targetType === 'reel') {
            const post = await this.posts.findOne({
                where: { id: targetId },
                select: ['id', 'kind', 'authorId', 'deletedAt'],
            });
            if (!post || post.deletedAt) {
                throw new common_1.NotFoundException(targetType === 'reel' ? 'Reel not found' : 'Post not found');
            }
            if (post.kind !== targetType) {
                throw new common_1.BadRequestException(targetType === 'reel'
                    ? 'That id is a post, not a reel'
                    : 'That id is a reel, not a post');
            }
            if (post.authorId === reporterId) {
                throw new common_1.BadRequestException('You cannot report your own content');
            }
            return;
        }
        if (targetType === 'comment') {
            const comment = await this.comments.findOne({
                where: { id: targetId },
                select: ['id', 'userId', 'deletedAt'],
            });
            if (!comment || comment.deletedAt) {
                throw new common_1.NotFoundException('Comment not found');
            }
            if (comment.userId === reporterId) {
                throw new common_1.BadRequestException('You cannot report your own comment');
            }
            return;
        }
        const message = await this.messages.findOne({ where: { id: targetId } });
        if (!message || message.deletedAt) {
            throw new common_1.NotFoundException('Message not found');
        }
        if (message.senderId === reporterId) {
            throw new common_1.BadRequestException('You cannot report your own message');
        }
        const conversation = await this.conversations.findOne({
            where: { id: message.conversationId },
        });
        if (!conversation)
            throw new common_1.NotFoundException('Message not found');
        const member = await this.members.exist({
            where: { conversationId: conversation.id, userId: reporterId },
        });
        if (!member && conversation.createdBy !== reporterId) {
            throw new common_1.ForbiddenException('You can only report a message from a chat you are in');
        }
    }
};
exports.SafetyService = SafetyService;
exports.SafetyService = SafetyService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(profile_block_entity_1.ProfileBlock)),
    __param(1, (0, typeorm_1.InjectRepository)(content_report_entity_1.ContentReport)),
    __param(2, (0, typeorm_1.InjectRepository)(user_block_entity_1.UserBlock)),
    __param(3, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(4, (0, typeorm_1.InjectRepository)(page_entity_1.Page)),
    __param(5, (0, typeorm_1.InjectRepository)(job_entity_1.Job)),
    __param(6, (0, typeorm_1.InjectRepository)(post_entity_1.Post)),
    __param(7, (0, typeorm_1.InjectRepository)(post_engagement_entities_1.PostComment)),
    __param(8, (0, typeorm_1.InjectRepository)(conversation_message_entity_1.ConversationMessage)),
    __param(9, (0, typeorm_1.InjectRepository)(conversation_entity_1.Conversation)),
    __param(10, (0, typeorm_1.InjectRepository)(conversation_member_entity_1.ConversationMember)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        follow_service_1.FollowService])
], SafetyService);
//# sourceMappingURL=safety.service.js.map