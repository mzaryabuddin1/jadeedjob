import { AccountService } from './account.service';
export declare class AccountController {
    private readonly account;
    constructor(account: AccountService);
    legal(req: any): Promise<{
        policies: {
            key: "terms" | "privacy";
            title: "Terms of use" | "Privacy policy";
            version: "2026-12-01";
            acceptedVersion: string;
            acceptedAt: Date;
            needsReacceptance: boolean;
        }[];
        needsReacceptance: boolean;
    }>;
    accept(req: any, body: {
        policies?: {
            key: string;
            version: string;
        }[];
    }): Promise<{
        policies: {
            key: "terms" | "privacy";
            title: "Terms of use" | "Privacy policy";
            version: "2026-12-01";
            acceptedVersion: string;
            acceptedAt: Date;
            needsReacceptance: boolean;
        }[];
        needsReacceptance: boolean;
    }>;
    devices(req: any): Promise<{
        data: {
            installationId: string;
            platform: string;
            updatedAt: Date;
        }[];
    }>;
    register(req: any, body: {
        installationId?: string;
        fcmToken?: string;
        platform?: string;
    }): Promise<{
        installationId: string;
        platform: string;
        updatedAt: Date;
    }>;
    refresh(installationId: string, body: {
        fcmToken?: string;
    }, req: any): Promise<{
        installationId: string;
        platform: string;
        updatedAt: Date;
    }>;
    remove(installationId: string, req: any): Promise<{
        message: string;
    }>;
}
