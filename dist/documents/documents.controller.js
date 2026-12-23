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
exports.DocumentsController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const documents_service_1 = require("./documents.service");
const upload = (0, platform_express_1.FileInterceptor)('file', {
    storage: (0, multer_1.memoryStorage)(),
    limits: { fileSize: 10 * 1024 * 1024 },
});
let DocumentsController = class DocumentsController {
    constructor(documents) {
        this.documents = documents;
    }
    addPersonal(file, body, req) {
        return this.documents.addPersonal(req.user.id, file, body?.title);
    }
    listPersonal(req) {
        return this.documents.listPersonal(req.user.id);
    }
    async personalFile(id, req) {
        const file = await this.documents.personalFile(req.user.id, id);
        return new common_1.StreamableFile(file.stream, {
            type: file.mimeType,
            disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
        });
    }
    removePersonal(id, req) {
        return this.documents.removePersonal(req.user.id, id);
    }
    addCredential(file, body, req) {
        return this.documents.addCredential(req.user.id, body.recordType, Number(body.recordId), file);
    }
    listCredentials(req, recordType, recordId) {
        return this.documents.listCredentials(req.user.id, recordType, recordId ? Number(recordId) : undefined);
    }
    async credentialFile(id, req) {
        const file = await this.documents.credentialFile(req.user.id, id);
        return new common_1.StreamableFile(file.stream, {
            type: file.mimeType,
            disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
        });
    }
    replaceCredential(id, file, req) {
        return this.documents.replaceCredential(req.user.id, id, file);
    }
    removeCredential(id, req) {
        return this.documents.removeCredential(req.user.id, id);
    }
};
exports.DocumentsController = DocumentsController;
__decorate([
    (0, common_1.Post)('documents'),
    (0, swagger_1.ApiOperation)({
        summary: 'Upload a private personal document',
        description: 'Multipart field `file` (PDF, JPG, PNG, or WEBP, max 10 MB). Optional `title`. The file is private: the response has no public URL. Download it with `GET /users/me/documents/{id}/file` and the owner JWT. Other accounts receive 404.',
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: { type: 'string', format: 'binary' },
                title: { type: 'string', example: 'CNIC' },
            },
        },
    }),
    (0, common_1.UseInterceptors)(upload),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "addPersonal", null);
__decorate([
    (0, common_1.Get)('documents'),
    (0, swagger_1.ApiOperation)({ summary: 'List my private personal documents' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "listPersonal", null);
__decorate([
    (0, common_1.Get)('documents/:id/file'),
    (0, swagger_1.ApiOperation)({ summary: 'Download one of my personal documents' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "personalFile", null);
__decorate([
    (0, common_1.Delete)('documents/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Delete one of my personal documents' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "removePersonal", null);
__decorate([
    (0, common_1.Post)('credential-documents'),
    (0, swagger_1.ApiOperation)({
        summary: 'Upload a document for an education, experience, or certification row',
        description: 'Multipart: `file`, `recordType` (`education` | `experience` | `certification`), `recordId`. The row must belong to the signed-in user. Private, same as personal documents.',
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['file', 'recordType', 'recordId'],
            properties: {
                file: { type: 'string', format: 'binary' },
                recordType: {
                    type: 'string',
                    enum: ['education', 'experience', 'certification'],
                },
                recordId: { type: 'number', example: 5 },
            },
        },
    }),
    (0, common_1.UseInterceptors)(upload),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "addCredential", null);
__decorate([
    (0, common_1.Get)('credential-documents'),
    (0, swagger_1.ApiOperation)({ summary: 'List my credential documents' }),
    (0, swagger_1.ApiQuery)({ name: 'recordType', required: false, enum: ['education', 'experience', 'certification'] }),
    (0, swagger_1.ApiQuery)({ name: 'recordId', required: false, type: Number }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('recordType')),
    __param(2, (0, common_1.Query)('recordId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "listCredentials", null);
__decorate([
    (0, common_1.Get)('credential-documents/:id/file'),
    (0, swagger_1.ApiOperation)({ summary: 'Download one credential document' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", Promise)
], DocumentsController.prototype, "credentialFile", null);
__decorate([
    (0, common_1.Patch)('credential-documents/:id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Replace a credential document',
        description: 'Multipart field `file`. The previous file is deleted.',
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, common_1.UseInterceptors)(upload),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "replaceCredential", null);
__decorate([
    (0, common_1.Delete)('credential-documents/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Delete a credential document' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], DocumentsController.prototype, "removeCredential", null);
exports.DocumentsController = DocumentsController = __decorate([
    (0, swagger_1.ApiTags)('Documents'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('users/me'),
    __metadata("design:paramtypes", [documents_service_1.DocumentsService])
], DocumentsController);
//# sourceMappingURL=documents.controller.js.map