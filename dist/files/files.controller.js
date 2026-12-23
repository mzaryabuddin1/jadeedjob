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
exports.FilesController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const multer_1 = require("multer");
const path_1 = require("path");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const swagger_errors_1 = require("../common/swagger-errors");
const files_service_1 = require("./files.service");
const ALLOWED = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;
let FilesController = class FilesController {
    constructor(filesService) {
        this.filesService = filesService;
    }
    async uploadFile(file, req) {
        this.filesService.assertPublicUpload(file);
        const fileUrl = await this.filesService.remember(req.user.id, file.filename);
        return {
            message: 'File uploaded successfully',
            fileName: file.filename,
            fileUrl,
        };
    }
};
exports.FilesController = FilesController;
__decorate([
    (0, common_1.Post)('upload'),
    (0, swagger_1.ApiOperation)({
        summary: 'Upload a public file (logo, photo, certificate)',
        description: [
            'JWT required. Multipart field `file`.',
            'Formats: JPG, PNG, WEBP, GIF, PDF. Maximum size: 10 MB.',
            '`fileUrl` is on the live API, for example `https://api.jobsloot.com/uploads/<file>`.',
            'Retry: a retry after a dropped connection uploads the file again and returns a new `fileUrl`. Keep the last successful URL. A failed attempt does not replace a file already saved on a profile or page.',
            'Orphan cleanup: a file that no profile, page, job, certificate, or chat message uses is deleted after 24 hours.',
            'Chat attachments use `POST /chat/attachments`. Personal and credential documents use `/users/me/documents` and `/users/me/credential-documents`. Those files stay private and are never given a public URL.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiOkResponse)({
        schema: {
            type: 'object',
            properties: {
                message: { type: 'string', example: 'File uploaded successfully' },
                fileName: { type: 'string', example: '1734000000000.png' },
                fileUrl: {
                    type: 'string',
                    example: 'https://api.jobsloot.com/uploads/1734000000000.png',
                },
            },
        },
    }),
    (0, swagger_1.ApiResponse)(swagger_errors_1.validationError),
    (0, swagger_1.ApiResponse)(swagger_errors_1.unauthorizedError),
    (0, swagger_1.ApiResponse)(swagger_errors_1.forbiddenError),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: { type: 'string', format: 'binary' },
            },
        },
    }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.diskStorage)({
            destination: './uploads',
            filename: (_req, file, callback) => {
                callback(null, `${Date.now()}${(0, path_1.extname)(file.originalname)}`);
            },
        }),
        limits: { files: 1, fileSize: files_service_1.PUBLIC_UPLOAD_MAX_BYTES },
        fileFilter: (_req, file, cb) => {
            if (!ALLOWED.test(file.mimetype)) {
                return cb(new common_1.BadRequestException('Upload a JPG, PNG, WEBP, GIF, or PDF file'), false);
            }
            cb(null, true);
        },
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], FilesController.prototype, "uploadFile", null);
exports.FilesController = FilesController = __decorate([
    (0, swagger_1.ApiTags)('Files'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('files'),
    __metadata("design:paramtypes", [files_service_1.FilesService])
], FilesController);
//# sourceMappingURL=files.controller.js.map