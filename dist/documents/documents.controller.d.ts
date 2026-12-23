import { StreamableFile } from '@nestjs/common';
import { DocumentsService } from './documents.service';
export declare class DocumentsController {
    private readonly documents;
    constructor(documents: DocumentsService);
    addPersonal(file: Express.Multer.File, body: {
        title?: string;
    }, req: any): Promise<{
        id: number;
        title: string;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        filePath: string;
    }>;
    listPersonal(req: any): Promise<{
        data: {
            id: number;
            title: string;
            originalName: string;
            mimeType: string;
            size: number;
            createdAt: Date;
            filePath: string;
        }[];
    }>;
    personalFile(id: number, req: any): Promise<StreamableFile>;
    removePersonal(id: number, req: any): Promise<{
        message: string;
    }>;
    addCredential(file: Express.Multer.File, body: {
        recordType: string;
        recordId: string;
    }, req: any): Promise<{
        id: number;
        recordType: "education" | "experience" | "certification";
        recordId: number;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        updatedAt: Date;
        filePath: string;
    }>;
    listCredentials(req: any, recordType?: string, recordId?: string): Promise<{
        data: {
            id: number;
            recordType: "education" | "experience" | "certification";
            recordId: number;
            originalName: string;
            mimeType: string;
            size: number;
            createdAt: Date;
            updatedAt: Date;
            filePath: string;
        }[];
    }>;
    credentialFile(id: number, req: any): Promise<StreamableFile>;
    replaceCredential(id: number, file: Express.Multer.File, req: any): Promise<{
        id: number;
        recordType: "education" | "experience" | "certification";
        recordId: number;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        updatedAt: Date;
        filePath: string;
    }>;
    removeCredential(id: number, req: any): Promise<{
        message: string;
    }>;
}
