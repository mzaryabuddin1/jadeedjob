import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { closeSync, openSync, promises as fs, readSync } from 'fs';
import { join } from 'path';
import {
  EntityManager,
  In,
  IsNull,
  LessThan,
  MoreThan,
  Repository,
} from 'typeorm';
import { MediaFile, MediaKind } from './media-file.entity';
import { publicOrigin } from 'src/common/public-url';
import { Post, PostMedia } from 'src/posts/entities/post.entity';
import { MuxAsset, MuxService } from './mux.service';

export const MEDIA_DIR = './uploads/media';

/** claimed mime type -> what the file's first bytes must look like */
const ALLOWED: Record<string, { kind: MediaKind; sniff: Sniff; ext: string }> =
  {
    'image/jpeg': { kind: 'image', sniff: 'jpeg', ext: '.jpg' },
    'image/png': { kind: 'image', sniff: 'png', ext: '.png' },
    'image/webp': { kind: 'image', sniff: 'webp', ext: '.webp' },
    'image/gif': { kind: 'image', sniff: 'gif', ext: '.gif' },
    'video/mp4': { kind: 'video', sniff: 'mp4', ext: '.mp4' },
    'video/quicktime': { kind: 'video', sniff: 'mp4', ext: '.mov' },
    'video/webm': { kind: 'video', sniff: 'webm', ext: '.webm' },
  };
type Sniff = 'jpeg' | 'png' | 'webp' | 'gif' | 'mp4' | 'webm';

export const allowedMimeTypes = () => Object.keys(ALLOWED);
export const extensionFor = (mime: string) => ALLOWED[mime]?.ext ?? '';

const mb = (n: number) => n * 1024 * 1024;
/** read at call time: .env is loaded after this file is imported */
export const maxImageBytes = () =>
  mb(Number(process.env.MEDIA_MAX_IMAGE_MB) || 10);
export const maxVideoBytes = () =>
  mb(Number(process.env.MEDIA_MAX_VIDEO_MB) || 100);
/** hard ceiling for multer; the real per-kind limits are enforced in register() */
export const MULTER_HARD_LIMIT = mb(500);

/** Look at the real file header: a renamed .exe with an image header is refused */
function sniffMatches(path: string, expected: Sniff): boolean {
  const fd = openSync(path, 'r');
  const buf = Buffer.alloc(16);
  try {
    readSync(fd, buf, 0, 16, 0);
  } finally {
    closeSync(fd);
  }
  switch (expected) {
    case 'jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'png':
      return buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'gif':
      return buf.subarray(0, 4).toString('ascii') === 'GIF8';
    case 'webp':
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'mp4':
      return buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'webm':
      return buf.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'));
  }
}

@Injectable()
export class MediaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(MediaFile) private readonly repo: Repository<MediaFile>,
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    private readonly mux: MuxService,
  ) {}

  publicUrl(filename: string) {
    return `${publicOrigin()}/uploads/media/${filename}`;
  }

  /** Validate the file multer just stored and record it */
  async register(userId: number, file: Express.Multer.File) {
    const spec = ALLOWED[file.mimetype];
    try {
      if (!spec) throw new BadRequestException('Unsupported file type');
      if (!sniffMatches(file.path, spec.sniff)) {
        throw new BadRequestException(
          'The file content does not match its type',
        );
      }
      const max = spec.kind === 'image' ? maxImageBytes() : maxVideoBytes();
      if (file.size > max) {
        throw new BadRequestException(
          `${spec.kind === 'image' ? 'Images' : 'Videos'} can be at most ${Math.round(max / 1048576)} MB`,
        );
      }
    } catch (err) {
      await this.unlink(file.filename);
      throw err;
    }

    const saved = await this.repo.save(
      this.repo.create({
        userId,
        kind: spec.kind,
        mimeType: file.mimetype,
        size: file.size,
        filename: file.filename,
        url: this.publicUrl(file.filename),
        usedAt: null,
      }),
    );
    return this.view(saved);
  }

  view(m: MediaFile) {
    const mux = m.provider === 'mux' && m.playbackId;
    return {
      id: m.id,
      kind: m.kind,
      url: m.url,
      mimeType: m.mimeType,
      size: m.size,
      provider: m.provider,
      status: m.status,
      durationMs: m.durationMs,
      thumbnailUrl: mux ? this.mux.thumbnailUrl(m.playbackId!) : null,
      errorMessage: m.errorMessage,
    };
  }

  /** What a post stores for one attached file */
  toPostMedia(f: MediaFile, thumb: MediaFile | null): PostMedia {
    return {
      id: f.id,
      kind: f.kind,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      provider: f.provider,
      playbackId: f.playbackId,
      durationMs: f.durationMs,
      thumbnailUrl:
        f.kind !== 'video'
          ? null
          : (thumb?.url ??
            (f.playbackId ? this.mux.thumbnailUrl(f.playbackId) : null)),
    };
  }

  // ── videos on Mux (streaming) ──

  /**
   * Step 1 for a streamed video: returns a one-time `uploadUrl` the phone PUTs the
   * file to directly. The row stays `processing` until Mux says it is ready.
   */
  async createVideoUpload(userId: number) {
    if (!this.mux.isConfigured()) {
      throw new ServiceUnavailableException(
        'Video streaming is not configured on this server',
      );
    }
    // cost guard: a user cannot pile up unfinished uploads
    const pending = await this.repo.count({
      where: {
        userId,
        provider: 'mux',
        status: 'processing',
        createdAt: MoreThan(new Date(Date.now() - 60 * 60 * 1000)),
      },
    });
    if (pending >= 10) {
      throw new BadRequestException(
        'Too many videos are still processing. Try again in a few minutes',
      );
    }

    const row = await this.repo.save(
      this.repo.create({
        userId,
        kind: 'video',
        mimeType: 'application/x-mpegURL',
        size: 0,
        filename: '',
        url: '',
        provider: 'mux',
        status: 'processing',
        usedAt: null,
      }),
    );
    try {
      const upload = await this.mux.createDirectUpload(String(row.id));
      row.providerUploadId = upload.id;
      await this.repo.update(row.id, { providerUploadId: upload.id });
      return { ...this.view(row), uploadUrl: upload.url };
    } catch (err) {
      await this.repo.delete(row.id);
      throw err;
    }
  }

  /** One of my files; a Mux video still processing is refreshed from Mux first */
  async getMine(userId: number, id: number) {
    const row = await this.repo.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('File not found');
    if (row.provider === 'mux' && row.status === 'processing') {
      await this.refreshFromMux(row);
    }
    return this.view(row);
  }

  /** Pull fallback for the webhook (also lets local dev work without a public URL) */
  private async refreshFromMux(row: MediaFile) {
    try {
      let assetId = row.providerAssetId;
      if (!assetId && row.providerUploadId) {
        const upload = await this.mux.getUpload(row.providerUploadId);
        assetId = upload?.asset_id ?? null;
        if (assetId) {
          row.providerAssetId = assetId;
          await this.repo.update(row.id, { providerAssetId: assetId });
        }
      }
      if (!assetId) return;
      const asset = await this.mux.getAsset(assetId);
      if (asset) await this.applyAsset(row, asset);
    } catch (err) {
      this.logger.warn(`Mux refresh of media ${row.id} failed: ${(err as Error)?.message}`);
    }
  }

  /** Move a processing row to ready / errored from what Mux reports */
  private async applyAsset(row: MediaFile, asset: MuxAsset) {
    if (row.status !== 'processing') return;

    if (asset.status === 'errored') {
      const message =
        asset.errors?.messages?.join(' ').slice(0, 250) || 'Video could not be processed';
      Object.assign(row, { status: 'errored', errorMessage: message });
      await this.repo.update(row.id, { status: 'errored', errorMessage: message });
      return;
    }
    if (asset.status !== 'ready') return;

    const playbackId =
      asset.playback_ids?.find((p) => p.policy === 'public')?.id ??
      asset.playback_ids?.[0]?.id;
    if (!playbackId) return;

    const durationMs = Math.round((asset.duration ?? 0) * 1000);
    const maxSeconds = Number(process.env.MEDIA_MAX_VIDEO_SECONDS) || 300;
    if (durationMs > maxSeconds * 1000) {
      const message = `Videos can be at most ${maxSeconds} seconds`;
      Object.assign(row, { status: 'errored', errorMessage: message });
      await this.repo.update(row.id, { status: 'errored', errorMessage: message });
      await this.mux.deleteAsset(asset.id);
      return;
    }

    const patch = {
      status: 'ready' as const,
      providerAssetId: asset.id,
      playbackId,
      durationMs,
      url: this.mux.hlsUrl(playbackId),
      errorMessage: null,
    };
    Object.assign(row, patch);
    await this.repo.update(row.id, patch);
  }

  /** Webhook events from Mux (already signature-checked by the controller) */
  async handleMuxEvent(event: { type?: string; data?: any }) {
    const d = event?.data ?? {};
    switch (event?.type) {
      case 'video.upload.asset_created': {
        if (d.id && d.asset_id) {
          await this.repo.update(
            { providerUploadId: d.id },
            { providerAssetId: d.asset_id },
          );
        }
        return;
      }
      case 'video.upload.cancelled':
      case 'video.upload.errored': {
        if (d.id) {
          await this.repo.update(
            { providerUploadId: d.id, status: 'processing' },
            { status: 'errored', errorMessage: 'The upload did not finish' },
          );
        }
        return;
      }
      case 'video.asset.ready':
      case 'video.asset.errored': {
        let row = d.id
          ? await this.repo.findOne({ where: { providerAssetId: d.id } })
          : null;
        // asset_created webhook may arrive after ready: fall back to our passthrough id
        if (!row && /^[0-9]+$/.test(String(d.passthrough ?? ''))) {
          row = await this.repo.findOne({
            where: { id: Number(d.passthrough), provider: 'mux' },
          });
        }
        if (row) await this.applyAsset(row, d as MuxAsset);
        return;
      }
    }
  }

  /**
   * Take ownership of the files a post wants to attach: they must be the
   * author's and still unused. Marks them used inside the caller's transaction.
   * Returned in the same order as `ids`.
   */
  async claim(userId: number, ids: number[], manager?: EntityManager) {
    if (!ids.length) return [];
    const repo = manager ? manager.getRepository(MediaFile) : this.repo;

    const rows = await repo.find({
      where: { id: In(ids), userId, usedAt: IsNull() },
    });
    if (rows.length !== new Set(ids).size) {
      throw new BadRequestException(
        'Some media files do not exist, are not yours, or were already used',
      );
    }
    const notReady = rows.find((r) => r.status !== 'ready');
    if (notReady) {
      throw new BadRequestException(
        notReady.status === 'errored'
          ? 'A video failed to process. Upload it again'
          : 'A video is still processing. Try again in a moment',
      );
    }
    await repo.update({ id: In(ids) }, { usedAt: new Date() });

    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)!);
  }

  /**
   * Mark files unused when no live post still points at them.
   * A deleted post used to leave `usedAt` set, so the file stayed "in use".
   */
  async release(ids: number[], urls: string[] = []) {
    const uniqueIds = [...new Set(ids.map(Number).filter((id) => id > 0))];
    const uniqueUrls = [...new Set(urls.filter(Boolean))];
    if (!uniqueIds.length && !uniqueUrls.length) return;

    const rows = await this.repo.find({
      where: [
        ...(uniqueIds.length ? [{ id: In(uniqueIds) }] : []),
        ...(uniqueUrls.length ? [{ url: In(uniqueUrls) }] : []),
      ],
    });
    for (const row of rows) {
      if (await this.usedByLivePost(row)) continue;
      await this.repo.update(row.id, { usedAt: null });
    }
  }

  /** True when a post that is not deleted still references this file. */
  private async usedByLivePost(row: MediaFile) {
    const found = await this.postRepo
      .createQueryBuilder('p')
      .select('p.id')
      .where('p.deletedAt IS NULL')
      .andWhere(
        `EXISTS (
          SELECT 1 FROM JSON_TABLE(
            p.media,
            '$[*]' COLUMNS (
              mid INT PATH '$.id',
              thumb VARCHAR(500) PATH '$.thumbnailUrl'
            )
          ) jt
          WHERE jt.mid = :id OR jt.thumb = :url
        )`,
        { id: row.id, url: row.url },
      )
      .getOne();
    return !!found;
  }

  /** Delete one of my files that no live post uses */
  async deleteUnused(userId: number, id: number) {
    const row = await this.repo.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('File not found');
    if (row.usedAt && (await this.usedByLivePost(row))) {
      throw new BadRequestException('This file is used by a post');
    }
    await this.discard(row);
    await this.repo.delete(id);
    return { message: 'File deleted' };
  }

  // ── cleanup of abandoned uploads ──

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
          usedAt: IsNull(),
          createdAt: LessThan(new Date(Date.now() - 24 * 60 * 60 * 1000)),
        },
        take: 500,
      });
      for (const row of old) await this.discard(row);
      if (old.length) {
        await this.repo.delete(old.map((r) => r.id));
        this.logger.log(`Removed ${old.length} abandoned upload(s)`);
      }
    } catch (err) {
      this.logger.error(`Media cleanup failed: ${(err as Error)?.message}`);
    }
  }

  /** Remove the stored bytes, wherever they live */
  private async discard(row: MediaFile) {
    if (row.provider === 'mux') {
      if (row.providerAssetId) await this.mux.deleteAsset(row.providerAssetId);
      else if (row.providerUploadId) await this.mux.cancelUpload(row.providerUploadId);
      return;
    }
    await this.unlink(row.filename);
  }

  private async unlink(filename: string) {
    try {
      await fs.unlink(join(MEDIA_DIR, filename));
    } catch {
      /* already gone */
    }
  }
}
