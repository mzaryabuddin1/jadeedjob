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
exports.DocumentsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const fs_1 = require("fs");
const path_1 = require("path");
const typeorm_2 = require("typeorm");
const private_file_1 = require("../common/private-file");
const education_entity_1 = require("../users/entities/education.entity");
const work_experience_entity_1 = require("../users/entities/work-experience.entity");
const certification_entity_1 = require("../users/entities/certification.entity");
const user_document_entity_1 = require("./entities/user-document.entity");
const credential_document_entity_1 = require("./entities/credential-document.entity");
let DocumentsService = class DocumentsService {
    constructor(docs, credentials, education, experience, certifications) {
        this.docs = docs;
        this.credentials = credentials;
        this.education = education;
        this.experience = experience;
        this.certifications = certifications;
    }
    viewDoc(row) {
        return {
            id: row.id,
            title: row.title,
            originalName: row.originalName,
            mimeType: row.mimeType,
            size: row.size,
            createdAt: row.createdAt,
            filePath: `/users/me/documents/${row.id}/file`,
        };
    }
    viewCredential(row) {
        return {
            id: row.id,
            recordType: row.recordType,
            recordId: row.recordId,
            originalName: row.originalName,
            mimeType: row.mimeType,
            size: row.size,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            filePath: `/users/me/credential-documents/${row.id}/file`,
        };
    }
    async addPersonal(userId, file, title) {
        const meta = (0, private_file_1.assertPrivateUpload)(file);
        const dir = (0, private_file_1.ensurePrivateDir)('user-docs');
        await fs_1.promises.writeFile((0, path_1.join)(dir, meta.storedName), file.buffer);
        const saved = await this.docs.save(this.docs.create({
            userId,
            title: title?.trim() ? title.trim().slice(0, 120) : null,
            ...meta,
        }));
        return this.viewDoc(saved);
    }
    async listPersonal(userId) {
        const rows = await this.docs.find({
            where: { userId },
            order: { id: 'DESC' },
        });
        return { data: rows.map((row) => this.viewDoc(row)) };
    }
    async personalFile(userId, id) {
        const row = await this.docs.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        return {
            stream: (0, fs_1.createReadStream)((0, path_1.join)((0, private_file_1.ensurePrivateDir)('user-docs'), row.storedName)),
            mimeType: row.mimeType,
            originalName: row.originalName,
        };
    }
    async removePersonal(userId, id) {
        const row = await this.docs.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        await fs_1.promises.unlink((0, path_1.join)((0, private_file_1.ensurePrivateDir)('user-docs'), row.storedName)).catch(() => undefined);
        await this.docs.delete(row.id);
        return { message: 'Document deleted' };
    }
    async assertRecord(userId, recordType, recordId) {
        if (!credential_document_entity_1.CREDENTIAL_RECORD_TYPES.includes(recordType)) {
            throw new common_1.BadRequestException('recordType must be education, experience, or certification');
        }
        const type = recordType;
        const found = type === 'education'
            ? await this.education.exist({ where: { id: recordId, user: { id: userId } } })
            : type === 'experience'
                ? await this.experience.exist({ where: { id: recordId, user: { id: userId } } })
                : await this.certifications.exist({
                    where: { id: recordId, user: { id: userId } },
                });
        if (!found)
            throw new common_1.NotFoundException('Profile record not found');
        return type;
    }
    async addCredential(userId, recordType, recordId, file) {
        const type = await this.assertRecord(userId, recordType, recordId);
        const meta = (0, private_file_1.assertPrivateUpload)(file);
        const dir = (0, private_file_1.ensurePrivateDir)('credential-docs');
        await fs_1.promises.writeFile((0, path_1.join)(dir, meta.storedName), file.buffer);
        const saved = await this.credentials.save(this.credentials.create({ userId, recordType: type, recordId, ...meta }));
        return this.viewCredential(saved);
    }
    async listCredentials(userId, recordType, recordId) {
        const where = { userId };
        if (recordType)
            where.recordType = recordType;
        if (recordId)
            where.recordId = recordId;
        const rows = await this.credentials.find({
            where,
            order: { id: 'DESC' },
        });
        return { data: rows.map((row) => this.viewCredential(row)) };
    }
    async replaceCredential(userId, id, file) {
        const row = await this.credentials.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        const meta = (0, private_file_1.assertPrivateUpload)(file);
        const dir = (0, private_file_1.ensurePrivateDir)('credential-docs');
        await fs_1.promises.writeFile((0, path_1.join)(dir, meta.storedName), file.buffer);
        await fs_1.promises.unlink((0, path_1.join)(dir, row.storedName)).catch(() => undefined);
        Object.assign(row, meta);
        return this.viewCredential(await this.credentials.save(row));
    }
    async credentialFile(userId, id) {
        const row = await this.credentials.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        return {
            stream: (0, fs_1.createReadStream)((0, path_1.join)((0, private_file_1.ensurePrivateDir)('credential-docs'), row.storedName)),
            mimeType: row.mimeType,
            originalName: row.originalName,
        };
    }
    async removeCredential(userId, id) {
        const row = await this.credentials.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        await fs_1.promises
            .unlink((0, path_1.join)((0, private_file_1.ensurePrivateDir)('credential-docs'), row.storedName))
            .catch(() => undefined);
        await this.credentials.delete(row.id);
        return { message: 'Document deleted' };
    }
};
exports.DocumentsService = DocumentsService;
exports.DocumentsService = DocumentsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_document_entity_1.UserDocument)),
    __param(1, (0, typeorm_1.InjectRepository)(credential_document_entity_1.CredentialDocument)),
    __param(2, (0, typeorm_1.InjectRepository)(education_entity_1.Education)),
    __param(3, (0, typeorm_1.InjectRepository)(work_experience_entity_1.WorkExperience)),
    __param(4, (0, typeorm_1.InjectRepository)(certification_entity_1.Certification)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], DocumentsService);
//# sourceMappingURL=documents.service.js.map