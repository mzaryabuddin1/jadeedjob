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
exports.MediaController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const media_service_1 = require("./media.service");
let MediaController = class MediaController {
    constructor(media) {
        this.media = media;
    }
    upload(file, req) {
        if (!file)
            throw new common_1.BadRequestException('No file provided (field: file)');
        return this.media.register(req.user.id, file);
    }
    createVideoUpload(req) {
        return this.media.createVideoUpload(req.user.id);
    }
    getOne(id, req) {
        return this.media.getMine(req.user.id, id);
    }
    remove(id, req) {
        return this.media.deleteUnused(req.user.id, id);
    }
};
exports.MediaController = MediaController;
__decorate([
    (0, common_1.Post)('upload'),
    (0, swagger_1.ApiOperation)({
        summary: 'Upload an image or video for a post / reel',
        description: [
            'Multipart field `file`. Images: JPG, PNG, WEBP, GIF (max 10 MB). Videos: MP4, MOV, WEBM (max 100 MB). The real file content is checked, not only its name.',
            'Returns `{ id, kind, url, mimeType, size }`. `url` is `https://api.jobsloot.com/uploads/media/<file>`. Send the `id` in `mediaIds` of `POST /posts` (a reel needs exactly one video; send an image id as `thumbnailMediaId` for the cover).',
            'Retry: a retry uploads the file again and returns a new `id`. Keep the last successful id. A failed attempt does not change a file already attached to a post.',
            'Orphan cleanup: files that no post uses within 24 hours are deleted automatically. Videos support seeking (HTTP range requests).',
            'Reels and videos: prefer `POST /media/video-upload` (streamed HLS from Mux, loads smoothly on slow networks). This endpoint stores the video as a plain MP4 on our server and is kept for images and as a fallback.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['file'],
            properties: { file: { type: 'string', format: 'binary' } },
        },
    }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.diskStorage)({
            destination: media_service_1.MEDIA_DIR,
            filename: (req, file, cb) => cb(null, `${req.user?.id ?? 0}-${Date.now()}-${Math.round(Math.random() * 1e9)}${(0, media_service_1.extensionFor)(file.mimetype)}`),
        }),
        fileFilter: (_req, file, cb) => {
            if (!(0, media_service_1.allowedMimeTypes)().includes(file.mimetype)) {
                return cb(new common_1.BadRequestException('Only JPG, PNG, WEBP, GIF images and MP4, MOV, WEBM videos are allowed'), false);
            }
            cb(null, true);
        },
        limits: { files: 1, fileSize: media_service_1.MULTER_HARD_LIMIT },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], MediaController.prototype, "upload", null);
__decorate([
    (0, common_1.Post)('video-upload'),
    (0, swagger_1.ApiOperation)({
        summary: 'Start a streamed video upload (recommended for reels and videos)',
        description: [
            'Step 1: call this. Returns `{ id, status: "processing", uploadUrl }`.',
            'Step 2: the app uploads the video file straight to `uploadUrl` with an HTTP `PUT` (raw file body, no auth header, no multipart). It never passes through our server, so large videos are fast and do not load the API.',
            'Step 3: poll `GET /media/{id}` every 2-3 seconds until `status` is `ready` (or `errored`, with `errorMessage`). When ready the file has `url` (HLS playlist .m3u8, plays on ExoPlayer/AVPlayer/video_player), `thumbnailUrl` (first frame) and `durationMs`.',
            'Step 4: send the `id` in `mediaIds` of `POST /posts` as usual. A video that is not `ready` is refused there. Unused videos are deleted after 24 hours.',
            'Videos longer than 5 minutes (env `MEDIA_MAX_VIDEO_SECONDS`) are rejected; a reel is at most 180 seconds. Max 10 unfinished videos per hour per user. 503 when the server has no Mux keys.',
        ].join('\n'),
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], MediaController.prototype, "createVideoUpload", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, throttler_1.Throttle)({ default: { limit: 120, ttl: 60000 } }),
    (0, swagger_1.ApiOperation)({
        summary: 'Status of one of my uploaded files (poll while a video is processing)',
        description: 'Returns `{ id, kind, url, mimeType, size, provider, status: processing|ready|errored, durationMs, thumbnailUrl, errorMessage }`. For a streamed video that is still processing this also asks Mux, so it works even when the webhook cannot reach the server.',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], MediaController.prototype, "getOne", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Delete an uploaded file that no live post uses',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], MediaController.prototype, "remove", null);
exports.MediaController = MediaController = __decorate([
    (0, swagger_1.ApiTags)('Media'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttler_1.Throttle)({ default: { limit: 60, ttl: 60000 } }),
    (0, common_1.Controller)('media'),
    __metadata("design:paramtypes", [media_service_1.MediaService])
], MediaController);
//# sourceMappingURL=media.controller.js.map