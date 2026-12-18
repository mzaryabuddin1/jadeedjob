import { UsersService } from './users.service';
import { Request } from 'express';
import { AuthService } from 'src/auth/auth.service';
import { FirebaseService } from 'src/firebase/firebase.service';
import { PagesService } from 'src/pages/pages.service';
export declare class UsersController {
    private readonly usersService;
    private readonly authService;
    private firebaseService;
    private readonly pagesService;
    constructor(usersService: UsersService, authService: AuthService, firebaseService: FirebaseService, pagesService: PagesService);
    updateMe(req: Request, body: any): Promise<{
        message: string;
        user: any;
    }>;
    sendDeletionOtp(req: any): Promise<{
        message: string;
        expiresInSeconds: number;
        otp: string;
    }>;
    confirmDeletion(req: any, body: {
        code: string;
        transfers?: {
            pageId: number;
            userId: number;
        }[];
    }): Promise<{
        message: string;
        requestedAt: string;
        recoverableUntil: string;
        recoveryDays: number;
        behavior: string;
    }>;
    cancelDeletion(req: any): Promise<{
        message: string;
    }>;
    getMyPreferences(req: any): Promise<{
        data: number[];
    }>;
    getMyUsername(req: any): Promise<{
        username: string;
        canChangeNow: boolean;
        nextChangeAt: Date;
        cooldownDays: number;
    }>;
    changeMyUsername(req: any, body: {
        username: string;
    }): Promise<{
        message: string;
        username: string;
        canChangeNow: boolean;
        nextChangeAt: Date;
        cooldownDays: number;
    }>;
    usernameAvailable(req: any, username: string, purpose?: string, pageId?: string): Promise<{
        username: string;
        valid: boolean;
        available: boolean;
    } | {
        match: {
            name: string;
            username: string;
            avatar: string;
        };
    }>;
    getNotificationSettings(req: any): Promise<import("../notification/notification-settings").NotificationSettings>;
    updateNotificationSettings(req: any, body: {
        push?: boolean;
        email?: boolean;
    }): Promise<import("../notification/notification-settings").NotificationSettings>;
}
