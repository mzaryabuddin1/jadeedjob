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
var ChatAttachmentsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatAttachmentsService = exports.CHAT_ATTACHMENT_MAX_BYTES = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const fs_1 = require("fs");
const path_1 = require("path");
const typeorm_2 = require("typeorm");
const private_file_1 = require("../common/private-file");
const public_url_1 = require("../common/public-url");
const chat_attachment_entity_1 = require("./entities/chat-attachment.entity");
const conversations_service_1 = require("./conversations.service");
const ALLOWED = {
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
exports.CHAT_ATTACHMENT_MAX_BYTES = 100 * 1024 * 1024;
let ChatAttachmentsService = ChatAttachmentsService_1 = class ChatAttachmentsService {
    constructor(repo, conversations) {
        this.repo = repo;
        this.conversations = conversations;
        this.logger = new common_1.Logger(ChatAttachmentsService_1.name);
        this.timer = null;
    }
    fileUrl(id) {
        return `${(0, public_url_1.publicOrigin)()}/chat/attachments/${id}/file`;
    }
    view(row) {
        return {
            id: row.id,
            originalName: row.originalName,
            mimeType: row.mimeType,
            size: row.size,
            filePath: `/chat/attachments/${row.id}/file`,
            fileUrl: this.fileUrl(row.id),
        };
    }
    async upload(userId, file) {
        if (!file)
            throw new common_1.BadRequestException('A file is required');
        const spec = ALLOWED[file.mimetype];
        if (!spec) {
            throw new common_1.BadRequestException('Upload a JPG, PNG, WEBP, GIF, MP4, MOV, WEBM, MP3, M4A, AAC, WAV, or PDF file');
        }
        if (file.size > spec.maxMb * 1024 * 1024) {
            throw new common_1.BadRequestException(`This file can be at most ${spec.maxMb} MB`);
        }
        const storedName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${spec.ext}`;
        const dir = (0, private_file_1.ensurePrivateDir)('chat');
        await fs_1.promises.writeFile((0, path_1.join)(dir, storedName), file.buffer);
        const saved = await this.repo.save(this.repo.create({
            userId,
            conversationId: null,
            messageId: null,
            storedName,
            originalName: (file.originalname || 'file').slice(0, 180),
            mimeType: file.mimetype,
            size: file.size,
        }));
        return this.view(saved);
    }
    async claim(userId, attachmentId, conversationId) {
        const row = await this.repo.findOne({ where: { id: attachmentId } });
        if (!row || row.userId !== userId) {
            throw new common_1.BadRequestException('Attachment not found');
        }
        if (row.messageId) {
            throw new common_1.BadRequestException('This attachment was already sent');
        }
        row.conversationId = conversationId;
        await this.repo.save(row);
        return row;
    }
    async bindMessage(attachmentId, messageId) {
        await this.repo.update(attachmentId, { messageId });
    }
    async file(userId, id) {
        const row = await this.repo.findOne({ where: { id } });
        if (!row)
            throw new common_1.NotFoundException('Attachment not found');
        if (row.userId !== userId) {
            if (!row.conversationId) {
                throw new common_1.ForbiddenException('You cannot open this attachment');
            }
            await this.conversations.requireAccess(row.conversationId, userId);
        }
        return {
            stream: (0, fs_1.createReadStream)((0, path_1.join)((0, private_file_1.ensurePrivateDir)('chat'), row.storedName)),
            mimeType: row.mimeType,
            originalName: row.originalName,
        };
    }
    onModuleInit() {
        if (process.env.NOTIFICATION_WORKER === 'off')
            return;
        this.timer = setInterval(() => void this.cleanup(), 60 * 60 * 1000);
        this.timer.unref?.();
    }
    onModuleDestroy() {
        if (this.timer)
            clearInterval(this.timer);
    }
    async cleanup() {
        try {
            const old = await this.repo.find({
                where: {
                    messageId: (0, typeorm_2.IsNull)(),
                    createdAt: (0, typeorm_2.LessThan)(new Date(Date.now() - 24 * 60 * 60 * 1000)),
                },
                take: 200,
            });
            for (const row of old) {
                await fs_1.promises
                    .unlink((0, path_1.join)((0, private_file_1.ensurePrivateDir)('chat'), row.storedName))
                    .catch(() => undefined);
            }
            if (old.length) {
                await this.repo.delete(old.map((row) => row.id));
                this.logger.log(`Removed ${old.length} unused chat attachment(s)`);
            }
        }
        catch (err) {
            this.logger.error(`Chat attachment cleanup failed: ${err?.message}`);
        }
    }
};
exports.ChatAttachmentsService = ChatAttachmentsService;
exports.ChatAttachmentsService = ChatAttachmentsService = ChatAttachmentsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(chat_attachment_entity_1.ChatAttachment)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        conversations_service_1.ConversationsService])
], ChatAttachmentsService);
//# sourceMappingURL=chat-attachments.service.js.map