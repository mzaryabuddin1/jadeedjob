import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createReadStream, promises as fs } from 'fs';
import { join } from 'path';
import { Repository } from 'typeorm';
import {
  assertPrivateUpload,
  ensurePrivateDir,
} from 'src/common/private-file';
import { Education } from 'src/users/entities/education.entity';
import { WorkExperience } from 'src/users/entities/work-experience.entity';
import { Certification } from 'src/users/entities/certification.entity';
import { UserDocument } from './entities/user-document.entity';
import {
  CREDENTIAL_RECORD_TYPES,
  CredentialDocument,
  CredentialRecordType,
} from './entities/credential-document.entity';

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(UserDocument)
    private readonly docs: Repository<UserDocument>,
    @InjectRepository(CredentialDocument)
    private readonly credentials: Repository<CredentialDocument>,
    @InjectRepository(Education)
    private readonly education: Repository<Education>,
    @InjectRepository(WorkExperience)
    private readonly experience: Repository<WorkExperience>,
    @InjectRepository(Certification)
    private readonly certifications: Repository<Certification>,
  ) {}

  private viewDoc(row: UserDocument) {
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

  private viewCredential(row: CredentialDocument) {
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

  async addPersonal(userId: number, file: Express.Multer.File, title?: string) {
    const meta = assertPrivateUpload(file);
    const dir = ensurePrivateDir('user-docs');
    await fs.writeFile(join(dir, meta.storedName), file.buffer);
    const saved = await this.docs.save(
      this.docs.create({
        userId,
        title: title?.trim() ? title.trim().slice(0, 120) : null,
        ...meta,
      }),
    );
    return this.viewDoc(saved);
  }

  async listPersonal(userId: number) {
    const rows = await this.docs.find({
      where: { userId },
      order: { id: 'DESC' },
    });
    return { data: rows.map((row) => this.viewDoc(row)) };
  }

  async personalFile(userId: number, id: number) {
    const row = await this.docs.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Document not found');
    return {
      stream: createReadStream(join(ensurePrivateDir('user-docs'), row.storedName)),
      mimeType: row.mimeType,
      originalName: row.originalName,
    };
  }

  async removePersonal(userId: number, id: number) {
    const row = await this.docs.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Document not found');
    await fs.unlink(join(ensurePrivateDir('user-docs'), row.storedName)).catch(() => undefined);
    await this.docs.delete(row.id);
    return { message: 'Document deleted' };
  }

  private async assertRecord(
    userId: number,
    recordType: string,
    recordId: number,
  ): Promise<CredentialRecordType> {
    if (!CREDENTIAL_RECORD_TYPES.includes(recordType as CredentialRecordType)) {
      throw new BadRequestException(
        'recordType must be education, experience, or certification',
      );
    }
    const type = recordType as CredentialRecordType;
    const found =
      type === 'education'
        ? await this.education.exist({ where: { id: recordId, user: { id: userId } } })
        : type === 'experience'
          ? await this.experience.exist({ where: { id: recordId, user: { id: userId } } })
          : await this.certifications.exist({
              where: { id: recordId, user: { id: userId } },
            });
    if (!found) throw new NotFoundException('Profile record not found');
    return type;
  }

  async addCredential(
    userId: number,
    recordType: string,
    recordId: number,
    file: Express.Multer.File,
  ) {
    const type = await this.assertRecord(userId, recordType, recordId);
    const meta = assertPrivateUpload(file);
    const dir = ensurePrivateDir('credential-docs');
    await fs.writeFile(join(dir, meta.storedName), file.buffer);
    const saved = await this.credentials.save(
      this.credentials.create({ userId, recordType: type, recordId, ...meta }),
    );
    return this.viewCredential(saved);
  }

  async listCredentials(
    userId: number,
    recordType?: string,
    recordId?: number,
  ) {
    const where: Record<string, unknown> = { userId };
    if (recordType) where.recordType = recordType;
    if (recordId) where.recordId = recordId;
    const rows = await this.credentials.find({
      where,
      order: { id: 'DESC' },
    });
    return { data: rows.map((row) => this.viewCredential(row)) };
  }

  async replaceCredential(
    userId: number,
    id: number,
    file: Express.Multer.File,
  ) {
    const row = await this.credentials.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Document not found');
    const meta = assertPrivateUpload(file);
    const dir = ensurePrivateDir('credential-docs');
    await fs.writeFile(join(dir, meta.storedName), file.buffer);
    await fs.unlink(join(dir, row.storedName)).catch(() => undefined);
    Object.assign(row, meta);
    return this.viewCredential(await this.credentials.save(row));
  }

  async credentialFile(userId: number, id: number) {
    const row = await this.credentials.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Document not found');
    return {
      stream: createReadStream(
        join(ensurePrivateDir('credential-docs'), row.storedName),
      ),
      mimeType: row.mimeType,
      originalName: row.originalName,
    };
  }

  async removeCredential(userId: number, id: number) {
    const row = await this.credentials.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Document not found');
    await fs
      .unlink(join(ensurePrivateDir('credential-docs'), row.storedName))
      .catch(() => undefined);
    await this.credentials.delete(row.id);
    return { message: 'Document deleted' };
  }
}
