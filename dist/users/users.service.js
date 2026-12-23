"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("./entities/user.entity");
const firebase_service_1 = require("../firebase/firebase.service");
const username_util_1 = require("./username.util");
const notification_settings_1 = require("../notification/notification-settings");
const pages_service_1 = require("../pages/pages.service");
const otp_service_1 = require("../otp/otp.service");
const field_error_1 = require("../common/field-error");
const share_url_1 = require("../common/share-url");
let UsersService = class UsersService {
    constructor(userRepo, firebaseService, pagesService, otpService) {
        this.userRepo = userRepo;
        this.firebaseService = firebaseService;
        this.pagesService = pagesService;
        this.otpService = otpService;
    }
    async getUserById(id) {
        const user = await this.userRepo.findOne({
            where: { id },
            relations: ['country', 'language', 'cityEntity'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return user;
    }
    async updateUser(id, data) {
        const user = await this.userRepo.findOne({
            where: { id },
            relations: ['country', 'language', 'cityEntity'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        Object.assign(user, data);
        return this.userRepo.save(user);
    }
    async findUsersByIds(ids) {
        return this.userRepo.find({
            where: { id: (0, typeorm_2.In)(ids) },
        });
    }
    async getUserPreference(userId) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'filter_preferences'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        const data = (user.filter_preferences ?? [])
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0);
        return { data };
    }
    async getNotificationSettings(userId) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'notification_settings'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return (0, notification_settings_1.resolveNotificationSettings)(user.notification_settings);
    }
    async updateNotificationSettings(userId, patch) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'email', 'notification_settings'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (patch.email === true && !user.email) {
            throw new common_1.BadRequestException('Add an email to your account before enabling email notifications');
        }
        const next = {
            ...(0, notification_settings_1.resolveNotificationSettings)(user.notification_settings),
            ...patch,
        };
        await this.userRepo.update({ id: userId }, { notification_settings: next });
        return next;
    }
    nextUsernameChangeAt(changedAt) {
        if (!changedAt)
            return null;
        const next = new Date(new Date(changedAt).getTime() + username_util_1.USERNAME_COOLDOWN_MS);
        return next.getTime() > Date.now() ? next : null;
    }
    async getUsernameInfo(userId) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'username', 'usernameChangedAt'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        const next = this.nextUsernameChangeAt(user.usernameChangedAt);
        return {
            username: user.username,
            canChangeNow: !next,
            nextChangeAt: next,
            cooldownDays: username_util_1.USERNAME_COOLDOWN_DAYS,
        };
    }
    async checkUsernameAvailable(userId, raw, purpose) {
        const username = (0, username_util_1.normalizeUsername)(raw);
        if (!username_util_1.USERNAME_PATTERN.test(username)) {
            const invalid = {
                username,
                valid: false,
                available: false,
                reason: username_util_1.USERNAME_RULES_TEXT,
            };
            if (purpose === 'claim_username') {
                return {
                    username: invalid.username,
                    valid: invalid.valid,
                    available: invalid.available,
                    reason: invalid.reason,
                };
            }
            return invalid;
        }
        const owner = await this.userRepo
            .createQueryBuilder('u')
            .select(['u.id'])
            .where('LOWER(u.username) = :username', { username })
            .getOne();
        if (purpose === 'claim_username') {
            return {
                username,
                valid: true,
                available: !owner,
            };
        }
        if (owner?.id === userId) {
            return {
                username,
                valid: true,
                available: false,
                reason: 'This is already your username',
            };
        }
        if (owner) {
            return {
                username,
                valid: true,
                available: false,
                reason: 'Username already taken',
            };
        }
        return { username, valid: true, available: true };
    }
    async changeUsername(userId, raw) {
        const username = (0, username_util_1.normalizeUsername)(raw);
        if (!username_util_1.USERNAME_PATTERN.test(username)) {
            throw new common_1.BadRequestException(username_util_1.USERNAME_RULES_TEXT);
        }
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'username', 'usernameChangedAt'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (user.username?.toLowerCase() === username) {
            (0, field_error_1.validationFailed)([
                { field: 'username', message: 'This is already your username' },
            ]);
        }
        const next = this.nextUsernameChangeAt(user.usernameChangedAt);
        if (next) {
            const nextChangeAt = next.toISOString();
            throw new common_1.BadRequestException({
                message: `You can change your username once every ${username_util_1.USERNAME_COOLDOWN_DAYS} days. Next change available at ${nextChangeAt}`,
                nextChangeAt,
                errors: [
                    {
                        field: 'username',
                        message: `You can change your username again at ${nextChangeAt}`,
                    },
                ],
            });
        }
        const taken = await this.userRepo
            .createQueryBuilder('u')
            .select(['u.id'])
            .where('LOWER(u.username) = :username', { username })
            .getOne();
        if (taken && taken.id !== userId) {
            throw new common_1.ConflictException({
                message: 'Username already taken',
                code: 'USERNAME_TAKEN',
                field: 'username',
                errors: [{ field: 'username', message: 'Username already taken' }],
            });
        }
        const changedAt = new Date();
        try {
            await this.userRepo.update({ id: userId }, { username, usernameChangedAt: changedAt });
        }
        catch (err) {
            if (err?.code === 'ER_DUP_ENTRY') {
                throw new common_1.ConflictException({
                    message: 'Username already taken',
                    code: 'USERNAME_TAKEN',
                    field: 'username',
                    errors: [{ field: 'username', message: 'Username already taken' }],
                });
            }
            throw err;
        }
        return {
            message: 'Username updated',
            username,
            canChangeNow: false,
            nextChangeAt: new Date(changedAt.getTime() + username_util_1.USERNAME_COOLDOWN_MS),
            cooldownDays: username_util_1.USERNAME_COOLDOWN_DAYS,
        };
    }
    async updateUserFilterPreferences(userId, newFilters) {
        const unique = [...new Set(newFilters.map(Number))].filter((n) => !Number.isNaN(n) && n > 0);
        if (unique.length < 4) {
            throw new common_1.BadRequestException('Select at least 4 filter preferences');
        }
        if (unique.length > 30) {
            throw new common_1.BadRequestException('You can select at most 30 filter preferences');
        }
        const user = await this.userRepo
            .createQueryBuilder('u')
            .select(['u.id', 'u.filter_preferences', 'u.fcmTokens'])
            .where('u.id = :userId', { userId })
            .getOne();
        if (!user)
            return;
        const oldFilters = user.filter_preferences || [];
        user.filter_preferences = unique;
        await this.userRepo.save(user);
        for (const token of user.fcmTokens || []) {
            await this.firebaseService.updateFilterSubscriptions(token, oldFilters, unique);
        }
        return user;
    }
    deletionKey(userId) {
        return `delete-account:${userId}`;
    }
    async sendDeletionOtp(userId) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'phone'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (!user.phone) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'phone',
                    message: 'Add a phone number before deleting this account',
                },
            ]);
        }
        const otp = this.otpService.generateOTP(this.deletionKey(userId), { userId }, 'phone');
        return {
            message: 'OTP sent to your phone',
            expiresInSeconds: 300,
            otp,
        };
    }
    async confirmDeletion(userId, code, transfers) {
        const key = this.deletionKey(userId);
        const entry = this.otpService.getOtpEntry(key);
        if (!entry ||
            entry.used ||
            entry.code !== String(code).trim() ||
            entry.expiresAt.getTime() < Date.now()) {
            (0, field_error_1.validationFailed)([
                { field: 'code', message: 'Invalid or expired code' },
            ]);
        }
        const owned = await this.pagesService.listOwnedPages(userId);
        const nextOwner = new Map(transfers.map((t) => [Number(t.pageId), Number(t.userId)]));
        const missing = owned.filter((page) => !nextOwner.has(page.id));
        if (missing.length) {
            throw new common_1.ConflictException({
                message: 'Transfer ownership of these pages before deleting the account',
                code: 'PAGE_OWNERSHIP_CONFLICT',
                pages: missing.map((page) => ({
                    id: page.id,
                    page_name: page.page_name,
                    username: page.username,
                    shareUrl: (0, share_url_1.pageShareUrl)(page.id),
                })),
            });
        }
        for (const page of owned) {
            await this.pagesService.transferOwnership(page.id, userId, nextOwner.get(page.id));
        }
        const requestedAt = new Date();
        await this.userRepo.update(userId, { deletionRequestedAt: requestedAt });
        this.otpService.deleteOtp(key);
        const recoverableUntil = new Date(requestedAt.getTime() + share_url_1.ACCOUNT_RECOVERY_MS);
        return {
            message: 'Account scheduled for deletion',
            requestedAt: requestedAt.toISOString(),
            recoverableUntil: recoverableUntil.toISOString(),
            recoveryDays: share_url_1.ACCOUNT_RECOVERY_DAYS,
            behavior: 'The public profile is hidden immediately. The account can be restored with POST /users/me/deletion/cancel until recoverableUntil. After that it is anonymized and cannot be restored. Owned pages must be transferred before this call succeeds.',
        };
    }
    async cancelDeletion(userId) {
        const user = await this.userRepo.findOne({
            where: { id: userId },
            select: ['id', 'deletionRequestedAt', 'isBanned'],
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (!user.deletionRequestedAt) {
            return { message: 'This account is not scheduled for deletion' };
        }
        const purgeAt = new Date(new Date(user.deletionRequestedAt).getTime() + share_url_1.ACCOUNT_RECOVERY_MS);
        if (purgeAt.getTime() <= Date.now() || user.isBanned) {
            throw new common_1.GoneException('The 30-day recovery window has ended. This account can no longer be restored');
        }
        await this.userRepo.update(userId, { deletionRequestedAt: null });
        return { message: 'Account deletion cancelled' };
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        firebase_service_1.FirebaseService,
        pages_service_1.PagesService,
        otp_service_1.OtpService])
], UsersService);
//# sourceMappingURL=users.service.js.map