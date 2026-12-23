import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createReadStream, promises as fs } from 'fs';
import { join } from 'path';
import { IsNull, LessThan, Repository } from 'typeorm';
import { ensurePrivateDir } from 'src/common/private-file';
import { publicOrigin } from 'src/common/public-url';
import { ChatAttachment } from './entities/chat-attachment.entity';
import { ConversationsService } from './conversations.service';

const ALLOWED: Record<string, { ext: string; maxMb: number }> = {
  'image/jpeg': { ext: '.jpg', maxMb: 10 },
  'image/png': { ext: '.png', maxMb: 10 },
  'image/webp': { ext: '.webp', maxMb: 10 },
  'image/gif': { ext: '.gif', maxMb: 10 },
  'video/mp4': { ext: '.mp4', maxMb: 100 },
  'video/quicktime': { ext: '.mov', maxMb: 100 },
  'video/webm': { ext: '.webm', maxMb: 100 },
  'audio/mpeg': { ext: '.mp3', maxMb: 20 },
  'audio/mp4': { ext: '.m4a', maxMb: 20 },
  'audio/aac': { ext: '.aac', maxMb: 20 },
  'audio/wav': { ext: '.wav', maxMb: 20 },
  'application/pdf': { ext: '.pdf', maxMb: 10 },
};

export const CHAT_ATTACHMENT_MAX_BYTES = 100 * 1024 * 1024;

@Injectable()
export class ChatAttachmentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChatAttachmentsService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(ChatAttachment)
    private readonly repo: Repository<ChatAttachment>,
    private readonly conversations: ConversationsService,
  ) {}

  fileUrl(id: number) {
    return `${publicOrigin()}/chat/attachments/${id}/file`;
  }

  view(row: ChatAttachment) {
    return {
      id: row.id,
      originalName: row.originalName,
      mimeType: row.mimeType,
      size: row.size,
      filePath: `/chat/attachments/${row.id}/file`,
      fileUrl: this.fileUrl(row.id),
    };
  }

  async upload(userId: number, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('A file is required');
    const spec = ALLOWED[file.mimetype];
    if (!spec) {
      throw new BadRequestException(
        'Upload a JPG, PNG, WEBP, GIF, MP4, MOV, WEBM, MP3, M4A, AAC, WAV, or PDF file',
      );
    }
    if (file.size > spec.maxMb * 1024 * 1024) {
      throw new BadRequestException(`This file can be at most ${spec.maxMb} MB`);
    }
    const storedName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${spec.ext}`;
    const dir = ensurePrivateDir('chat');
    await fs.writeFile(join(dir, storedName), file.buffer);
    const saved = await this.repo.save(
      this.repo.create({
        userId,
        conversationId: null,
        messageId: null,
        storedName,
        originalName: (file.originalname || 'file').slice(0, 180),
        mimeType: file.mimetype,
        size: file.size,
      }),
    );
    return this.view(saved);
  }

  async claim(userId: number, attachmentId: number, conversationId: number) {
    const row = await this.repo.findOne({ where: { id: attachmentId } });
    if (!row || row.userId !== userId) {
      throw new BadRequestException('Attachment not found');
    }
    if (row.messageId) {
      throw new BadRequestException('This attachment was already sent');
    }
    row.conversationId = conversationId;
    await this.repo.save(row);
    return row;
  }

  async bindMessage(attachmentId: number, messageId: number) {
    await this.repo.update(attachmentId, { messageId });
  }

  async file(userId: number, id: number) {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Attachment not found');
    if (row.userId !== userId) {
      if (!row.conversationId) {
        throw new ForbiddenException('You cannot open this attachment');
      }
      await this.conversations.requireAccess(row.conversationId, userId);
    }
    return {
      stream: createReadStream(join(ensurePrivateDir('chat'), row.storedName)),
      mimeType: row.mimeType,
      originalName: row.originalName,
    };
  }

  onModuleInit() {
    if (process.env.NOTIFICATION_WORKER === 'off') return;
    this.timer = setInterval(() => void this.cleanup(), 60 * 60 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async cleanup() {
    try {
      const old = await this.repo.find({
        where: {
          messageId: IsNull(),
          createdAt: LessThan(new Date(Date.now() - 24 * 60 * 60 * 1000)),
        },
        take: 200,
      });
      for (const row of old) {
        await fs
          .unlink(join(ensurePrivateDir('chat'), row.storedName))
          .catch(() => undefined);
      }
      if (old.length) {
        await this.repo.delete(old.map((row) => row.id));
        this.logger.log(`Removed ${old.length} unused chat attachment(s)`);
      }
    } catch (err) {
      this.logger.error(
        `Chat attachment cleanup failed: ${(err as Error)?.message}`,
      );
    }
  }
}
