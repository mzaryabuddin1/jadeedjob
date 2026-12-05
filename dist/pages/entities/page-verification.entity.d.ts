import { Page } from './page.entity';
export type VerificationRequestStatus = 'pending' | 'approved' | 'rejected';
export declare const VERIFICATION_DOC_TYPES: readonly ["business_license", "registration_certificate", "tax_document", "id_proof", "utility_bill", "other"];
export type VerificationDocType = (typeof VERIFICATION_DOC_TYPES)[number];
export type VerificationDocument = {
    type: VerificationDocType;
    originalName: string;
    storedName: string;
    mimeType: string;
    size: number;
};
export type PageLegalDetails = {
    business_name?: string;
    page_type?: string;
    business_registration_number?: string;
    registration_authority?: string;
    tax_identification_number?: string;
    representative_name?: string;
    representative_designation?: string;
    representative_email?: string;
    representative_phone?: string;
};
export declare class PageVerificationRequest {
    id: number;
    pageId: number;
    page: Page;
    submittedBy: number;
    documents: VerificationDocument[];
    notes: string | null;
    legalDetails: PageLegalDetails | null;
    status: VerificationRequestStatus;
    reviewedBy: string | null;
    reviewedAt: Date | null;
    rejectionReason: string | null;
    createdAt: Date;
    updatedAt: Date;
}
