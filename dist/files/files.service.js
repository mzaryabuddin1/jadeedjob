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
var FilesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FilesService = exports.PUBLIC_UPLOAD_MAX_BYTES = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const fs_1 = require("fs");
const path_1 = require("path");
const typeorm_2 = require("typeorm");
const public_url_1 = require("../common/public-url");
const uploaded_file_entity_1 = require("./entities/uploaded-file.entity");
const ALLOWED = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
]);
exports.PUBLIC_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
let FilesService = FilesService_1 = class FilesService {
    constructor(repo, db) {
        this.repo = repo;
        this.db = db;
        this.logger = new common_1.Logger(FilesService_1.name);
        this.timer = null;
    }
    getFileUrl(fileName) {
        return `${(0, public_url_1.publicOrigin)()}/uploads/${fileName}`;
    }
    assertPublicUpload(file) {
        if (!file)
            throw new common_1.BadRequestException('No file provided');
        if (!ALLOWED.has(file.mimetype)) {
            throw new common_1.BadRequestException('Upload a JPG, PNG, WEBP, GIF, or PDF file');
        }
        if (file.size > exports.PUBLIC_UPLOAD_MAX_BYTES) {
            throw new common_1.BadRequestException('A file can be at most 10 MB');
        }
    }
    async remember(userId, filename) {
        const url = this.getFileUrl(filename);
        await this.repo.save(this.repo.create({ userId, filename, url }));
        return url;
    }
    deleteFile(fileName) {
        const filePath = (0, path_1.join)(__dirname, '../../uploads', fileName);
        if ((0, fs_1.existsSync)(filePath)) {
            (0, fs_1.unlinkSync)(filePath);
        }
        else {
            throw new common_1.NotFoundException('File not found');
        }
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
                    createdAt: (0, typeorm_2.LessThan)(new Date(Date.now() - 24 * 60 * 60 * 1000)),
                },
                take: 300,
            });
            let removed = 0;
            for (const row of old) {
                if (await this.isReferenced(row.filename))
                    continue;
                const filePath = (0, path_1.join)(__dirname, '../../uploads', row.filename);
                if ((0, fs_1.existsSync)(filePath))
                    (0, fs_1.unlinkSync)(filePath);
                await this.repo.delete(row.id);
                removed++;
            }
            if (removed)
                this.logger.log(`Removed ${removed} unused public upload(s)`);
        }
        catch (err) {
            this.logger.error(`Public upload cleanup failed: ${err?.message}`);
        }
    }
    async isReferenced(filename) {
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
            if (rows.length)
                return true;
        }
        return false;
    }
};
exports.FilesService = FilesService;
exports.FilesService = FilesService = FilesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(uploaded_file_entity_1.UploadedFileRecord)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.DataSource])
], FilesService);
//# sourceMappingURL=files.service.js.map