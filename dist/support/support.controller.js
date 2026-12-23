"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const multer_1 = require("multer");
const jwt = __importStar(require("jsonwebtoken"));
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const support_service_1 = require("./support.service");
const upload = (0, platform_express_1.FileInterceptor)('file', {
    storage: (0, multer_1.memoryStorage)(),
    limits: { fileSize: 10 * 1024 * 1024 },
});
let SupportController = class SupportController {
    constructor(support) {
        this.support = support;
    }
    contactInfo() {
        return this.support.contactInfo();
    }
    contactMessage(req, body) {
        const name = String(body?.name ?? '').trim();
        const email = String(body?.email ?? '').trim();
        const message = String(body?.message ?? '').trim();
        if (!name || !email || !message) {
            throw new common_1.BadRequestException('name, email, and message are required');
        }
        let userId;
        const header = String(req.headers?.authorization ?? '');
        if (header.startsWith('Bearer ')) {
            try {
                const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
                userId = decoded.id;
            }
            catch {
                userId = undefined;
            }
        }
        return this.support.createContact({
            userId,
            name,
            email,
            phone: body?.phone,
            message,
        });
    }
    list(req) {
        return this.support.listTickets(req.user.id);
    }
    create(req, body) {
        const subject = String(body?.subject ?? '').trim();
        const message = String(body?.message ?? '').trim();
        if (!subject || !message) {
            throw new common_1.BadRequestException('subject and message are required');
        }
        return this.support.createTicket(req.user.id, subject, message);
    }
    get(id, req) {
        return this.support.getTicket(req.user.id, id);
    }
    messages(id, req) {
        return this.support.listMessages(req.user.id, id);
    }
    reply(id, body, req) {
        const message = String(body?.message ?? '').trim();
        if (!message)
            throw new common_1.BadRequestException('message is required');
        return this.support.addMessage(req.user.id, id, message);
    }
    attach(id, file, req) {
        return this.support.addAttachment(req.user.id, id, file);
    }
    async attachmentFile(id, attachmentId, req) {
        const file = await this.support.attachmentFile(req.user.id, id, attachmentId);
        return new common_1.StreamableFile(file.stream, {
            type: file.mimeType,
            disposition: `inline; filename="${file.originalName.replace(/"/g, '')}"`,
        });
    }
};
exports.SupportController = SupportController;
__decorate([
    (0, common_1.Get)('contact-info'),
    (0, swagger_1.ApiOperation)({
        summary: 'Support contact details',
        description: 'Public. Values come from `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `SUPPORT_WHATSAPP`, and `SUPPORT_HOURS`. A field is `null` when that contact is not configured.',
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "contactInfo", null);
__decorate([
    (0, common_1.Post)('contact-messages'),
    (0, swagger_1.ApiOperation)({
        summary: 'Send a Contact Us message',
        description: 'Public. JWT is optional; when sent, the message is linked to that account. Body: `name`, `email`, `message`, optional `phone`.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['name', 'email', 'message'],
            properties: {
                name: { type: 'string', example: 'Ali Khan' },
                email: { type: 'string', example: 'ali@example.com' },
                phone: { type: 'string', nullable: true },
                message: { type: 'string', example: 'I cannot update my phone number.' },
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "contactMessage", null);
__decorate([
    (0, common_1.Get)('tickets'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'My support tickets' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('tickets'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Open a support ticket' }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['subject', 'message'],
            properties: {
                subject: { type: 'string', example: 'Cannot change my phone' },
                message: { type: 'string', example: 'The OTP never arrives.' },
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('tickets/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Ticket details, status, messages, and attachments' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "get", null);
__decorate([
    (0, common_1.Get)('tickets/:id/messages'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Ticket conversation' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "messages", null);
__decorate([
    (0, common_1.Post)('tickets/:id/messages'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Reply on a ticket' }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['message'],
            properties: { message: { type: 'string' } },
        },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "reply", null);
__decorate([
    (0, common_1.Post)('tickets/:id/attachments'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({
        summary: 'Attach a private file to a ticket',
        description: 'Multipart field `file`. PDF or image, max 10 MB. No public URL.',
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, common_1.UseInterceptors)(upload),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], SupportController.prototype, "attach", null);
__decorate([
    (0, common_1.Get)('tickets/:id/attachments/:attachmentId/file'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Download a ticket attachment' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Param)('attachmentId', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, Object]),
    __metadata("design:returntype", Promise)
], SupportController.prototype, "attachmentFile", null);
exports.SupportController = SupportController = __decorate([
    (0, swagger_1.ApiTags)('Support'),
    (0, common_1.Controller)('support'),
    __metadata("design:paramtypes", [support_service_1.SupportService])
], SupportController);
//# sourceMappingURL=support.controller.js.map