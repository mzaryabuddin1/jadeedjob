import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { extname, join } from 'path';

export const PRIVATE_ROOT = './private-uploads';

const ALLOWED: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function ensurePrivateDir(folder: string) {
  const dir = join(PRIVATE_ROOT, folder);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

/** PDF or image only. The stored name is random; the original name is metadata. */
export function assertPrivateUpload(file?: Express.Multer.File) {
  if (!file) throw new BadRequestException('A file is required');
  const ext = ALLOWED[file.mimetype];
  if (!ext) {
    throw new BadRequestException('Upload a PDF, JPG, PNG, or WEBP file');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new BadRequestException('A document can be at most 10 MB');
  }
  return {
    storedName: `${randomUUID()}${ext || extname(file.originalname)}`,
    originalName: file.originalname.slice(0, 180),
    mimeType: file.mimetype,
    size: file.size,
  };
}
