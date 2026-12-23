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
exports.AccountController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const account_service_1 = require("./account.service");
let AccountController = class AccountController {
    constructor(account) {
        this.account = account;
    }
    legal(req) {
        return this.account.legalStatus(req.user.id);
    }
    accept(req, body) {
        return this.account.acceptLegal(req.user.id, body?.policies ?? []);
    }
    devices(req) {
        return this.account.listDevices(req.user.id);
    }
    register(req, body) {
        return this.account.registerDevice(req.user.id, String(body?.installationId ?? ''), String(body?.fcmToken ?? ''), body?.platform);
    }
    refresh(installationId, body, req) {
        if (!body?.fcmToken)
            throw new common_1.BadRequestException('fcmToken is required');
        return this.account.refreshDevice(req.user.id, installationId, body.fcmToken);
    }
    remove(installationId, req) {
        return this.account.removeDevice(req.user.id, installationId);
    }
};
exports.AccountController = AccountController;
__decorate([
    (0, common_1.Get)('legal-acceptances'),
    (0, swagger_1.ApiOperation)({
        summary: 'Current policy versions and whether I must accept them again',
        description: 'Each policy has `key`, `version`, `acceptedVersion`, `acceptedAt`, and `needsReacceptance`. When a policy version changes, `needsReacceptance` becomes true until `POST /users/me/legal-acceptances` records the new version.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "legal", null);
__decorate([
    (0, common_1.Post)('legal-acceptances'),
    (0, swagger_1.ApiOperation)({
        summary: 'Record acceptance of the current policies',
        description: 'Body: `{ "policies": [{ "key": "terms", "version": "2026-12-01" }, { "key": "privacy", "version": "2026-12-01" }] }`. The version must be the current one returned by GET.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['policies'],
            properties: {
                policies: {
                    type: 'array',
                    items: {
                        type: 'object',
                        required: ['key', 'version'],
                        properties: {
                            key: { type: 'string', enum: ['terms', 'privacy'] },
                            version: { type: 'string', example: '2026-12-01' },
                        },
                    },
                },
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "accept", null);
__decorate([
    (0, common_1.Get)('push-devices'),
    (0, swagger_1.ApiOperation)({
        summary: 'My registered push devices',
        description: 'Does not return the FCM token.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "devices", null);
__decorate([
    (0, common_1.Post)('push-devices'),
    (0, swagger_1.ApiOperation)({
        summary: 'Register a device and its FCM token',
        description: '`installationId` is created by the app once per install. Registering the same installation again replaces its token.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['installationId', 'fcmToken'],
            properties: {
                installationId: { type: 'string', example: 'install-29-a' },
                fcmToken: { type: 'string' },
                platform: { type: 'string', example: 'android' },
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "register", null);
__decorate([
    (0, common_1.Patch)('push-devices/:installationId'),
    (0, swagger_1.ApiOperation)({ summary: 'Refresh the FCM token for one installation' }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['fcmToken'],
            properties: { fcmToken: { type: 'string' } },
        },
    }),
    __param(0, (0, common_1.Param)('installationId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "refresh", null);
__decorate([
    (0, common_1.Delete)('push-devices/:installationId'),
    (0, swagger_1.ApiOperation)({
        summary: 'Remove a device on logout',
        description: 'Stops push to that installation. Call it before or with `POST /auth/logout`.',
    }),
    __param(0, (0, common_1.Param)('installationId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AccountController.prototype, "remove", null);
exports.AccountController = AccountController = __decorate([
    (0, swagger_1.ApiTags)('Account'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('users/me'),
    __metadata("design:paramtypes", [account_service_1.AccountService])
], AccountController);
//# sourceMappingURL=account.controller.js.map