import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { Page } from 'src/pages/entities/page.entity';
import { Job } from 'src/job/entities/job.entity';
import { Post } from 'src/posts/entities/post.entity';
import { PostComment } from 'src/posts/entities/post-engagement.entities';
import { Conversation } from 'src/chat/entities/conversation.entity';
import { ConversationMember } from 'src/chat/entities/conversation-member.entity';
import { ConversationMessage } from 'src/chat/entities/conversation-message.entity';
import { UserBlock } from 'src/chat/entities/user-block.entity';
import { FollowService, fullName } from 'src/follow/follow.service';
import { ProfileBlock, BlockTargetType } from './entities/profile-block.entity';
import {
  ContentReport,
  ReportTargetType,
} from './entities/content-report.entity';
import { REPORT_REASON_KEYS, REPORT_REASONS } from './report-reasons';

@Injectable()
export class SafetyService {
  constructor(
    @InjectRepository(ProfileBlock)
    private readonly blocks: Repository<ProfileBlock>,
    @InjectRepository(ContentReport)
    private readonly reports: Repository<ContentReport>,
    @InjectRepository(UserBlock)
    private readonly chatBlocks: Repository<UserBlock>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Page) private readonly pages: Repository<Page>,
    @InjectRepository(Job) private readonly jobs: Repository<Job>,
    @InjectRepository(Post) private readonly posts: Repository<Post>,
    @InjectRepository(PostComment)
    private readonly comments: Repository<PostComment>,
    @InjectRepository(ConversationMessage)
    private readonly messages: Repository<ConversationMessage>,
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(ConversationMember)
    private readonly members: Repository<ConversationMember>,
    private readonly follow: FollowService,
  ) {}

  reasons() {
    return { data: REPORT_REASONS };
  }

  async listBlocks(userId: number) {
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
      ? await this.users.find({ where: { id: In(userIds) } })
      : [];
    const pages = pageIds.length
      ? await this.pages.find({ where: { id: In(pageIds) } })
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
            targetType: 'user' as const,
            name: user ? fullName(user) : null,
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
            targetType: 'page' as const,
            page_name: page?.page_name ?? null,
            username: page?.username ?? null,
            page_logo: page?.page_logo ?? null,
            is_verified: page?.is_verified ?? false,
            blockedAt: row.createdAt,
          };
        }),
    };
  }

  async block(userId: number, targetType: BlockTargetType, targetId: number) {
    await this.assertBlockTarget(userId, targetType, targetId);
    await this.blocks
      .createQueryBuilder()
      .insert()
      .into(ProfileBlock)
      .values({ blockerId: userId, targetType, targetId })
      .orIgnore()
      .execute();
    if (targetType === 'user') {
      await this.chatBlocks
        .createQueryBuilder()
        .insert()
        .into(UserBlock)
        .values({ blockerId: userId, blockedId: targetId })
        .orIgnore()
        .execute();
      if (await this.follow.isFollowing(userId, 'user', targetId)) {
        await this.follow.unfollow(userId, 'user', targetId);
      }
    } else if (await this.follow.isFollowing(userId, 'page', targetId)) {
      await this.follow.unfollow(userId, 'page', targetId);
    }
    return { blocked: true, targetType, targetId };
  }

  async unblock(userId: number, targetType: BlockTargetType, targetId: number) {
    await this.blocks.delete({ blockerId: userId, targetType, targetId });
    if (targetType === 'user') {
      await this.chatBlocks.delete({ blockerId: userId, blockedId: targetId });
    }
    return { blocked: false, targetType, targetId };
  }

  async isBlocked(
    blockerId: number,
    targetType: BlockTargetType,
    targetId: number,
  ) {
    return this.blocks.exist({
      where: { blockerId, targetType, targetId },
    });
  }

  async userBlockedEitherWay(a: number, b: number) {
    return this.blocks.exist({
      where: [
        { blockerId: a, targetType: 'user', targetId: b },
        { blockerId: b, targetType: 'user', targetId: a },
      ],
    });
  }

  async report(
    reporterId: number,
    targetType: ReportTargetType,
    targetId: number,
    reason: string,
    details?: string,
  ) {
    if (!REPORT_REASON_KEYS.includes(reason as (typeof REPORT_REASON_KEYS)[number])) {
      throw new BadRequestException('Unknown report reason');
    }
    await this.assertReportTarget(reporterId, targetType, targetId);
    const note = details?.trim() ? details.trim().slice(0, 1000) : null;
    const existing = await this.reports.findOne({
      where: { reporterId, targetType, targetId },
    });
    if (existing) {
      return { ...this.reportView(existing), duplicate: true };
    }
    const saved = await this.reports.save(
      this.reports.create({
        reporterId,
        targetType,
        targetId,
        reason,
        details: note,
        status: 'open',
      }),
    );
    return { ...this.reportView(saved), duplicate: false };
  }

  private reportView(row: ContentReport) {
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

  private async assertBlockTarget(
    userId: number,
    targetType: BlockTargetType,
    targetId: number,
  ) {
    if (targetType === 'user') {
      if (targetId === userId) {
        throw new BadRequestException('You cannot block yourself');
      }
      const user = await this.users.findOne({
        where: { id: targetId },
        select: ['id', 'isBanned', 'deletionRequestedAt'],
      });
      if (!user || user.isBanned || user.deletionRequestedAt) {
        throw new NotFoundException('User not found');
      }
      return;
    }
    const page = await this.pages.findOne({
      where: { id: targetId },
      select: ['id', 'ownerId'],
    });
    if (!page) throw new NotFoundException('Page not found');
    if (page.ownerId === userId) {
      throw new BadRequestException('You cannot block your own page');
    }
  }

  private async assertReportTarget(
    reporterId: number,
    targetType: ReportTargetType,
    targetId: number,
  ) {
    if (targetType === 'profile') {
      if (targetId === reporterId) {
        throw new BadRequestException('You cannot report yourself');
      }
      if (!(await this.users.exist({ where: { id: targetId } }))) {
        throw new NotFoundException('Profile not found');
      }
      return;
    }
    if (targetType === 'page') {
      const page = await this.pages.findOne({
        where: { id: targetId },
        select: ['id', 'ownerId'],
      });
      if (!page) throw new NotFoundException('Page not found');
      if (page.ownerId === reporterId) {
        throw new BadRequestException('You cannot report your own page');
      }
      return;
    }
    if (targetType === 'job') {
      const job = await this.jobs.findOne({
        where: { id: targetId },
        select: ['id', 'createdBy'],
      });
      if (!job) throw new NotFoundException('Job not found');
      if (job.createdBy === reporterId) {
        throw new BadRequestException('You cannot report your own job');
      }
      return;
    }
    if (targetType === 'post' || targetType === 'reel') {
      const post = await this.posts.findOne({
        where: { id: targetId },
        select: ['id', 'kind', 'authorId', 'deletedAt'],
      });
      if (!post || post.deletedAt) {
        throw new NotFoundException(
          targetType === 'reel' ? 'Reel not found' : 'Post not found',
        );
      }
      if (post.kind !== targetType) {
        throw new BadRequestException(
          targetType === 'reel'
            ? 'That id is a post, not a reel'
            : 'That id is a reel, not a post',
        );
      }
      if (post.authorId === reporterId) {
        throw new BadRequestException('You cannot report your own content');
      }
      return;
    }
    if (targetType === 'comment') {
      const comment = await this.comments.findOne({
        where: { id: targetId },
        select: ['id', 'userId', 'deletedAt'],
      });
      if (!comment || comment.deletedAt) {
        throw new NotFoundException('Comment not found');
      }
      if (comment.userId === reporterId) {
        throw new BadRequestException('You cannot report your own comment');
      }
      return;
    }
    const message = await this.messages.findOne({ where: { id: targetId } });
    if (!message || message.deletedAt) {
      throw new NotFoundException('Message not found');
    }
    if (message.senderId === reporterId) {
      throw new BadRequestException('You cannot report your own message');
    }
    const conversation = await this.conversations.findOne({
      where: { id: message.conversationId },
    });
    if (!conversation) throw new NotFoundException('Message not found');
    const member = await this.members.exist({
      where: { conversationId: conversation.id, userId: reporterId },
    });
    if (!member && conversation.createdBy !== reporterId) {
      throw new ForbiddenException('You can only report a message from a chat you are in');
    }
  }
}
