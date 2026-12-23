import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, unlinkSync } from 'fs';
import { join } from 'path';
import { DataSource, LessThan, Repository } from 'typeorm';
import { publicOrigin } from 'src/common/public-url';
import { UploadedFileRecord } from './entities/uploaded-file.entity';

const ALLOWED = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

export const PUBLIC_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

@Injectable()
export class FilesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FilesService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(UploadedFileRecord)
    private readonly repo: Repository<UploadedFileRecord>,
    private readonly db: DataSource,
  ) {}

  getFileUrl(fileName: string): string {
    return `${publicOrigin()}/uploads/${fileName}`;
  }

  assertPublicUpload(file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    if (!ALLOWED.has(file.mimetype)) {
      throw new BadRequestException(
        'Upload a JPG, PNG, WEBP, GIF, or PDF file',
      );
    }
    if (file.size > PUBLIC_UPLOAD_MAX_BYTES) {
      throw new BadRequestException('A file can be at most 10 MB');
    }
  }

  async remember(userId: number | null, filename: string) {
    const url = this.getFileUrl(filename);
    await this.repo.save(
      this.repo.create({ userId, filename, url }),
    );
    return url;
  }

  deleteFile(fileName: string): void {
    const filePath = join(__dirname, '../../uploads', fileName);
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    } else {
      throw new NotFoundException('File not found');
    }
  }

  onModuleInit() {
    if (process.env.NOTIFICATION_WORKER === 'off') return;
    this.timer = setInterval(() => void this.cleanup(), 60 * 60 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Drop public uploads that nothing saved within 24 hours. */
  async cleanup() {
    try {
      const old = await this.repo.find({
        where: {
          createdAt: LessThan(new Date(Date.now() - 24 * 60 * 60 * 1000)),
        },
        take: 300,
      });
      let removed = 0;
      for (const row of old) {
        if (await this.isReferenced(row.filename)) continue;
        const filePath = join(__dirname, '../../uploads', row.filename);
        if (existsSync(filePath)) unlinkSync(filePath);
        await this.repo.delete(row.id);
        removed++;
      }
      if (removed) this.logger.log(`Removed ${removed} unused public upload(s)`);
    } catch (err) {
      this.logger.error(`Public upload cleanup failed: ${(err as Error)?.message}`);
    }
  }

  private async isReferenced(filename: string) {
    const like = `%${filename}%`;
    const checks = [
      'SELECT 1 FROM users WHERE profile_photo LIKE ? OR cover_photo LIKE ? LIMIT 1',
      'SELECT 1 FROM pages WHERE page_logo LIKE ? LIMIT 1',
      'SELECT 1 FROM jobs WHERE pictures LIKE ? LIMIT 1',
      'SELECT 1 FROM work_experience WHERE experience_certificate LIKE ? LIMIT 1',
      'SELECT 1 FROM education WHERE degree_document LIKE ? LIMIT 1',
      'SELECT 1 FROM certifications WHERE certificate_file LIKE ? LIMIT 1',
      'SELECT 1 FROM conversation_messages WHERE mediaUrl LIKE ? LIMIT 1',
    ];
    const params = [
      [like, like],
      [like],
      [like],
      [like],
      [like],
      [like],
      [like],
    ];
    for (let i = 0; i < checks.length; i++) {
      const rows = await this.db.query(checks[i], params[i]);
      if (rows.length) return true;
    }
    return false;
  }
}
