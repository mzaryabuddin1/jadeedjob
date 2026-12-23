import { Repository } from 'typeorm';
import { FirebaseService } from 'src/firebase/firebase.service';
import { User } from 'src/users/entities/user.entity';
import { LegalAcceptance } from './entities/legal-acceptance.entity';
import { PushDevice } from './entities/push-device.entity';
export declare const CURRENT_POLICIES: readonly [{
    readonly key: "terms";
    readonly title: "Terms of use";
    readonly version: "2026-12-01";
}, {
    readonly key: "privacy";
    readonly title: "Privacy policy";
    readonly version: "2026-12-01";
}];
export declare class AccountService {
    private readonly legal;
    private readonly devices;
    private readonly users;
    private readonly firebase;
    constructor(legal: Repository<LegalAcceptance>, devices: Repository<PushDevice>, users: Repository<User>, firebase: FirebaseService);
    legalStatus(userId: number): Promise<{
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
    acceptLegal(userId: number, items: {
        key: string;
        version: string;
    }[]): Promise<{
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
    private deviceView;
    listDevices(userId: number): Promise<{
        data: {
            installationId: string;
            platform: string;
            updatedAt: Date;
        }[];
    }>;
    registerDevice(userId: number, installationId: string, fcmToken: string, platform?: string): Promise<{
        installationId: string;
        platform: string;
        updatedAt: Date;
    }>;
    refreshDevice(userId: number, installationId: string, fcmToken: string): Promise<{
        installationId: string;
        platform: string;
        updatedAt: Date;
    }>;
    removeDevice(userId: number, installationId: string): Promise<{
        message: string;
    }>;
    private syncTokens;
}
