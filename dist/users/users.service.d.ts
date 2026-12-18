import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { FirebaseService } from 'src/firebase/firebase.service';
import { NotificationSettings } from 'src/notification/notification-settings';
import { PagesService } from 'src/pages/pages.service';
import { OtpService } from 'src/otp/otp.service';
export declare class UsersService {
    private readonly userRepo;
    private firebaseService;
    private readonly pagesService;
    private readonly otpService;
    constructor(userRepo: Repository<User>, firebaseService: FirebaseService, pagesService: PagesService, otpService: OtpService);
    getUserById(id: number): Promise<User>;
    updateUser(id: number, data: any): Promise<User>;
    findUsersByIds(ids: number[]): Promise<User[]>;
    getUserPreference(userId: number): Promise<{
        data: number[];
    }>;
    getNotificationSettings(userId: number): Promise<NotificationSettings>;
    updateNotificationSettings(userId: number, patch: Partial<NotificationSettings>): Promise<NotificationSettings>;
    private nextUsernameChangeAt;
    getUsernameInfo(userId: number): Promise<{
        username: string;
        canChangeNow: boolean;
        nextChangeAt: Date;
        cooldownDays: number;
    }>;
    checkUsernameAvailable(userId: number, raw: string, purpose?: 'claim_username'): Promise<{
        username: string;
        valid: boolean;
        available: boolean;
        reason: string;
    } | {
        username: string;
        valid: boolean;
        available: boolean;
    }>;
    changeUsername(userId: number, raw: string): Promise<{
        message: string;
        username: string;
        canChangeNow: boolean;
        nextChangeAt: Date;
        cooldownDays: number;
    }>;
    updateUserFilterPreferences(userId: number, newFilters: number[]): Promise<User>;
    private deletionKey;
    sendDeletionOtp(userId: number): Promise<{
        message: string;
        expiresInSeconds: number;
        otp: string;
    }>;
    confirmDeletion(userId: number, code: string, transfers: {
        pageId: number;
        userId: number;
    }[]): Promise<{
        message: string;
        requestedAt: string;
        recoverableUntil: string;
        recoveryDays: number;
        behavior: string;
    }>;
    cancelDeletion(userId: number): Promise<{
        message: string;
    }>;
}
