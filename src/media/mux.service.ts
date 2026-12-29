import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

export type MuxUpload = {
  id: string;
  url: string;
  status: string;
  asset_id?: string;
};

export type MuxAsset = {
  id: string;
  status: 'preparing' | 'ready' | 'errored';
  /** seconds */
  duration?: number;
  aspect_ratio?: string;
  passthrough?: string;
  playback_ids?: { id: string; policy: string }[];
  errors?: { type?: string; messages?: string[] };
};

/** Signatures older than this are refused (replay protection) */
const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

/**
 * Thin client for the Mux Video REST API (plain fetch, no SDK).
 * Env: MUX_TOKEN_ID, MUX_TOKEN_SECRET, MUX_WEBHOOK_SECRET.
 * Optional: MUX_TEST_MODE=true (free watermarked 10 s test assets),
 * MUX_API_BASE (override for tests).
 */
@Injectable()
export class MuxService {
  private readonly logger = new Logger(MuxService.name);

  isConfigured() {
    return !!(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
  }

  private get base() {
    return process.env.MUX_API_BASE || 'https://api.mux.com';
  }

  private async call<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<T | null> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Video streaming is not configured on this server',
      );
    }
    const auth = Buffer.from(
      `${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`,
    ).toString('base64');

    let res: Response;
    try {
      res = await fetch(`${this.base}${path}`, {
        method,
        headers: {
          Authorization: `Basic ${auth}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      this.logger.error(`Mux ${method} ${path} failed: ${(err as Error).message}`);
      throw new BadGatewayException('Video service is unreachable');
    }

    if (res.status === 404) return null;
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      this.logger.error(`Mux ${method} ${path} -> ${res.status} ${detail}`);
      throw new BadGatewayException('Video service rejected the request');
    }
    if (res.status === 204) return null;
    const json = (await res.json()) as { data: T };
    return json.data;
  }

  /** One-time URL the phone uploads the video to directly (bypasses our server) */
  async createDirectUpload(passthrough: string) {
    const upload = await this.call<MuxUpload>('POST', '/video/v1/uploads', {
      cors_origin: '*',
      new_asset_settings: {
        playback_policies: ['public'],
        video_quality: 'basic',
        passthrough,
        ...(process.env.MUX_TEST_MODE === 'true' ? { test: true } : {}),
      },
    });
    return upload!;
  }

  getUpload(id: string) {
    return this.call<MuxUpload>('GET', `/video/v1/uploads/${id}`);
  }

  getAsset(id: string) {
    return this.call<MuxAsset>('GET', `/video/v1/assets/${id}`);
  }

  async deleteAsset(id: string) {
    try {
      await this.call('DELETE', `/video/v1/assets/${id}`);
    } catch (err) {
      this.logger.warn(`Could not delete Mux asset ${id}: ${(err as Error).message}`);
    }
  }

  async cancelUpload(id: string) {
    try {
      await this.call('PUT', `/video/v1/uploads/${id}/cancel`);
    } catch (err) {
      this.logger.warn(`Could not cancel Mux upload ${id}: ${(err as Error).message}`);
    }
  }

  hlsUrl(playbackId: string) {
    return `https://stream.mux.com/${playbackId}.m3u8`;
  }

  /** Auto cover image (first frame) */
  thumbnailUrl(playbackId: string) {
    return `https://image.mux.com/${playbackId}/thumbnail.jpg?time=0`;
  }

  /**
   * `Mux-Signature: t=<unix>,v1=<hex hmac-sha256 of "<t>.<raw body>">`
   * Needs the untouched request body (see `rawBody: true` in main.ts).
   */
  verifyWebhook(rawBody: Buffer | undefined, header: string | undefined) {
    const secret = process.env.MUX_WEBHOOK_SECRET;
    if (!secret || !rawBody || !header) return false;

    const parts = Object.fromEntries(
      header.split(',').map((kv) => {
        const i = kv.indexOf('=');
        return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
      }),
    );
    const t = Number(parts.t);
    const v1 = parts.v1;
    if (!t || !v1) return false;
    if (Math.abs(Date.now() / 1000 - t) > WEBHOOK_TOLERANCE_SECONDS) return false;

    const expected = createHmac('sha256', secret)
      .update(`${t}.${rawBody.toString('utf8')}`)
      .digest();
    let given: Buffer;
    try {
      given = Buffer.from(v1, 'hex');
    } catch {
      return false;
    }
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}
