import { Repository } from 'typeorm';
import { Education } from 'src/users/entities/education.entity';
import { WorkExperience } from 'src/users/entities/work-experience.entity';
import { Certification } from 'src/users/entities/certification.entity';
import { UserDocument } from './entities/user-document.entity';
import { CredentialDocument } from './entities/credential-document.entity';
export declare class DocumentsService {
    private readonly docs;
    private readonly credentials;
    private readonly education;
    private readonly experience;
    private readonly certifications;
    constructor(docs: Repository<UserDocument>, credentials: Repository<CredentialDocument>, education: Repository<Education>, experience: Repository<WorkExperience>, certifications: Repository<Certification>);
    private viewDoc;
    private viewCredential;
    addPersonal(userId: number, file: Express.Multer.File, title?: string): Promise<{
        id: number;
        title: string;
        originalName: string;
        mimeType: string;
        size: number;
        createdAt: Date;
        filePath: string;
    }>;
    listPersonal(userId: number): Promise<{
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
    personalFile(userId: number, id: number): Promise<{
        stream: import("fs").ReadStream;
        mimeType: string;
        originalName: string;
    }>;
    removePersonal(userId: number, id: number): Promise<{
        message: string;
    }>;
    private assertRecord;
    addCredential(userId: number, recordType: string, recordId: number, file: Express.Multer.File): Promise<{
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
    listCredentials(userId: number, recordType?: string, recordId?: number): Promise<{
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
    replaceCredential(userId: number, id: number, file: Express.Multer.File): Promise<{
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
    credentialFile(userId: number, id: number): Promise<{
        stream: import("fs").ReadStream;
        mimeType: string;
        originalName: string;
    }>;
    removeCredential(userId: number, id: number): Promise<{
        message: string;
    }>;
}
