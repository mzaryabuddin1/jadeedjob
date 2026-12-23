export declare const CREDENTIAL_RECORD_TYPES: readonly ["education", "experience", "certification"];
export type CredentialRecordType = (typeof CREDENTIAL_RECORD_TYPES)[number];
export declare class CredentialDocument {
    id: number;
    userId: number;
    recordType: CredentialRecordType;
    recordId: number;
    originalName: string;
    storedName: string;
    mimeType: string;
    size: number;
    createdAt: Date;
    updatedAt: Date;
}
