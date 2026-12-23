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
exports.AccountService = exports.CURRENT_POLICIES = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const firebase_service_1 = require("../firebase/firebase.service");
const user_entity_1 = require("../users/entities/user.entity");
const legal_acceptance_entity_1 = require("./entities/legal-acceptance.entity");
const push_device_entity_1 = require("./entities/push-device.entity");
exports.CURRENT_POLICIES = [
    { key: 'terms', title: 'Terms of use', version: '2026-12-01' },
    { key: 'privacy', title: 'Privacy policy', version: '2026-12-01' },
];
let AccountService = class AccountService {
    constructor(legal, devices, users, firebase) {
        this.legal = legal;
        this.devices = devices;
        this.users = users;
        this.firebase = firebase;
    }
    async legalStatus(userId) {
        const rows = await this.legal.find({
            where: { userId },
            order: { id: 'DESC' },
        });
        const policies = exports.CURRENT_POLICIES.map((policy) => {
            const accepted = rows.find((row) => row.policyKey === policy.key && row.version === policy.version);
            const latest = rows.find((row) => row.policyKey === policy.key);
            return {
                key: policy.key,
                title: policy.title,
                version: policy.version,
                acceptedVersion: latest?.version ?? null,
                acceptedAt: accepted?.acceptedAt ?? null,
                needsReacceptance: !accepted,
            };
        });
        return {
            policies,
            needsReacceptance: policies.some((policy) => policy.needsReacceptance),
        };
    }
    async acceptLegal(userId, items) {
        if (!items.length) {
            throw new common_1.BadRequestException('Send the policies being accepted');
        }
        for (const item of items) {
            const current = exports.CURRENT_POLICIES.find((policy) => policy.key === item.key);
            if (!current) {
                throw new common_1.BadRequestException(`Unknown policy ${item.key}`);
            }
            if (current.version !== item.version) {
                throw new common_1.BadRequestException(`${item.key} version ${item.version} is not the current version ${current.version}`);
            }
            const exists = await this.legal.exist({
                where: { userId, policyKey: item.key, version: item.version },
            });
            if (!exists) {
                await this.legal.insert({
                    userId,
                    policyKey: item.key,
                    version: item.version,
                });
            }
        }
        await this.users.update(userId, { terms_and_condition: true });
        return this.legalStatus(userId);
    }
    deviceView(row) {
        return {
            installationId: row.installationId,
            platform: row.platform,
            updatedAt: row.updatedAt,
        };
    }
    async listDevices(userId) {
        const rows = await this.devices.find({
            where: { userId },
            order: { id: 'DESC' },
        });
        return { data: rows.map((row) => this.deviceView(row)) };
    }
    async registerDevice(userId, installationId, fcmToken, platform) {
        const install = installationId.trim();
        const token = fcmToken.trim();
        if (!install || !token) {
            throw new common_1.BadRequestException('installationId and fcmToken are required');
        }
        let row = await this.devices.findOne({
            where: { userId, installationId: install },
        });
        if (row) {
            row.fcmToken = token;
            row.platform = platform?.trim() || row.platform;
        }
        else {
            row = this.devices.create({
                userId,
                installationId: install,
                fcmToken: token,
                platform: platform?.trim() || null,
            });
        }
        await this.devices.save(row);
        await this.syncTokens(userId);
        return this.deviceView(row);
    }
    async refreshDevice(userId, installationId, fcmToken) {
        const row = await this.devices.findOne({
            where: { userId, installationId },
        });
        if (!row)
            throw new common_1.NotFoundException('Device not found');
        const token = fcmToken.trim();
        if (!token)
            throw new common_1.BadRequestException('fcmToken is required');
        row.fcmToken = token;
        await this.devices.save(row);
        await this.syncTokens(userId);
        return this.deviceView(row);
    }
    async removeDevice(userId, installationId) {
        const row = await this.devices.findOne({
            where: { userId, installationId },
        });
        if (!row)
            throw new common_1.NotFoundException('Device not found');
        await this.devices.delete(row.id);
        const stillUsed = await this.devices.exist({
            where: { userId, fcmToken: row.fcmToken },
        });
        if (!stillUsed) {
            const user = await this.users.findOne({
                where: { id: userId },
                select: ['id', 'fcmTokens'],
            });
            if (user) {
                user.fcmTokens = (user.fcmTokens || []).filter((token) => token !== row.fcmToken);
                await this.users.save(user);
            }
        }
        return { message: 'Device removed' };
    }
    async syncTokens(userId) {
        const user = await this.users.findOne({
            where: { id: userId },
            select: ['id', 'fcmTokens', 'filter_preferences'],
        });
        if (!user)
            return;
        const rows = await this.devices.find({ where: { userId } });
        const deviceTokens = rows.map((row) => row.fcmToken).filter(Boolean);
        const previous = user.fcmTokens || [];
        const next = [...new Set([...previous, ...deviceTokens])];
        user.fcmTokens = next;
        await this.users.save(user);
        const filters = user.filter_preferences || [];
        for (const token of next.filter((token) => !previous.includes(token))) {
            if (filters.length)
                await this.firebase.subscribeTokenToFilters(token, filters);
        }
    }
};
exports.AccountService = AccountService;
exports.AccountService = AccountService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(legal_acceptance_entity_1.LegalAcceptance)),
    __param(1, (0, typeorm_1.InjectRepository)(push_device_entity_1.PushDevice)),
    __param(2, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        firebase_service_1.FirebaseService])
], AccountService);
//# sourceMappingURL=account.service.js.map