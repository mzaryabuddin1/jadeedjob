"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var MuxService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MuxService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;
let MuxService = MuxService_1 = class MuxService {
    constructor() {
        this.logger = new common_1.Logger(MuxService_1.name);
    }
    isConfigured() {
        return !!(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
    }
    get base() {
        return process.env.MUX_API_BASE || 'https://api.mux.com';
    }
    async call(method, path, body) {
        if (!this.isConfigured()) {
            throw new common_1.ServiceUnavailableException('Video streaming is not configured on this server');
        }
        const auth = Buffer.from(`${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`).toString('base64');
        let res;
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
        }
        catch (err) {
            this.logger.error(`Mux ${method} ${path} failed: ${err.message}`);
            throw new common_1.BadGatewayException('Video service is unreachable');
        }
        if (res.status === 404)
            return null;
        if (!res.ok) {
            const detail = (await res.text().catch(() => '')).slice(0, 300);
            this.logger.error(`Mux ${method} ${path} -> ${res.status} ${detail}`);
            throw new common_1.BadGatewayException('Video service rejected the request');
        }
        if (res.status === 204)
            return null;
        const json = (await res.json());
        return json.data;
    }
    async createDirectUpload(passthrough) {
        const upload = await this.call('POST', '/video/v1/uploads', {
            cors_origin: '*',
            new_asset_settings: {
                playback_policies: ['public'],
                video_quality: 'basic',
                passthrough,
                ...(process.env.MUX_TEST_MODE === 'true' ? { test: true } : {}),
            },
        });
        return upload;
    }
    getUpload(id) {
        return this.call('GET', `/video/v1/uploads/${id}`);
    }
    getAsset(id) {
        return this.call('GET', `/video/v1/assets/${id}`);
    }
    async deleteAsset(id) {
        try {
            await this.call('DELETE', `/video/v1/assets/${id}`);
        }
        catch (err) {
            this.logger.warn(`Could not delete Mux asset ${id}: ${err.message}`);
        }
    }
    async cancelUpload(id) {
        try {
            await this.call('PUT', `/video/v1/uploads/${id}/cancel`);
        }
        catch (err) {
            this.logger.warn(`Could not cancel Mux upload ${id}: ${err.message}`);
        }
    }
    hlsUrl(playbackId) {
        return `https://stream.mux.com/${playbackId}.m3u8`;
    }
    thumbnailUrl(playbackId) {
        return `https://image.mux.com/${playbackId}/thumbnail.jpg?time=0`;
    }
    verifyWebhook(rawBody, header) {
        const secret = process.env.MUX_WEBHOOK_SECRET;
        if (!secret || !rawBody || !header)
            return false;
        const parts = Object.fromEntries(header.split(',').map((kv) => {
            const i = kv.indexOf('=');
            return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
        }));
        const t = Number(parts.t);
        const v1 = parts.v1;
        if (!t || !v1)
            return false;
        if (Math.abs(Date.now() / 1000 - t) > WEBHOOK_TOLERANCE_SECONDS)
            return false;
        const expected = (0, crypto_1.createHmac)('sha256', secret)
            .update(`${t}.${rawBody.toString('utf8')}`)
            .digest();
        let given;
        try {
            given = Buffer.from(v1, 'hex');
        }
        catch {
            return false;
        }
        return given.length === expected.length && (0, crypto_1.timingSafeEqual)(given, expected);
    }
};
exports.MuxService = MuxService;
exports.MuxService = MuxService = MuxService_1 = __decorate([
    (0, common_1.Injectable)()
], MuxService);
//# sourceMappingURL=mux.service.js.map