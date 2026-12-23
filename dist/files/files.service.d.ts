import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { UploadedFileRecord } from './entities/uploaded-file.entity';
export declare const PUBLIC_UPLOAD_MAX_BYTES: number;
export declare class FilesService implements OnModuleInit, OnModuleDestroy {
    private readonly repo;
    private readonly db;
    private readonly logger;
    private timer;
    constructor(repo: Repository<UploadedFileRecord>, db: DataSource);
    getFileUrl(fileName: string): string;
    assertPublicUpload(file?: Express.Multer.File): void;
    remember(userId: number | null, filename: string): Promise<string>;
    deleteFile(fileName: string): void;
    onModuleInit(): void;
    onModuleDestroy(): void;
    cleanup(): Promise<void>;
    private isReferenced;
}
