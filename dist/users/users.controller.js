"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const users_service_1 = require("./users.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const Joi = __importStar(require("joi"));
const joi_validation_pipe_1 = require("../common/pipes/joi-validation.pipe");
const auth_service_1 = require("../auth/auth.service");
const firebase_service_1 = require("../firebase/firebase.service");
const username_util_1 = require("./username.util");
const pages_service_1 = require("../pages/pages.service");
let UsersController = class UsersController {
    constructor(usersService, authService, firebaseService, pagesService) {
        this.usersService = usersService;
        this.authService = authService;
        this.firebaseService = firebaseService;
        this.pagesService = pagesService;
    }
    async updateMe(req, body) {
        const userId = req.user?.id;
        if (!userId)
            throw new common_1.NotFoundException('User not found or unauthorized');
        let newFilterPreferences;
        if (Array.isArray(body.filter_preferences)) {
            newFilterPreferences = body.filter_preferences;
            delete body.filter_preferences;
        }
        const forbidden = [
            'email',
            'phone',
            'passwordHash',
            'passwordSalt',
            'isBanned',
            'isVerified',
            'verified_by_admin_id',
            'kyc_status',
            'country',
            'cityEntity',
            'cityId',
            'googleId',
            'facebookId',
            'authProvider',
            'username',
            'usernameChangedAt',
        ];
        forbidden.forEach((field) => delete body[field]);
        if (body?.password) {
            const { salt, hash } = this.authService.hashPassword(body.password);
            body.passwordHash = hash;
            body.passwordSalt = salt;
            delete body.password;
        }
        const updatedUser = await this.usersService.updateUser(userId, body);
        if (newFilterPreferences) {
            const saved = await this.usersService.updateUserFilterPreferences(userId, newFilterPreferences);
            updatedUser.filter_preferences =
                saved?.filter_preferences ?? newFilterPreferences;
        }
        const { passwordHash, passwordSalt, ...safe } = updatedUser;
        return {
            message: 'Profile updated successfully',
            user: safe,
        };
    }
    sendDeletionOtp(req) {
        return this.usersService.sendDeletionOtp(req.user.id);
    }
    confirmDeletion(req, body) {
        return this.usersService.confirmDeletion(req.user.id, body.code, body.transfers ?? []);
    }
    cancelDeletion(req) {
        return this.usersService.cancelDeletion(req.user.id);
    }
    async getMyPreferences(req) {
        return await this.usersService.getUserPreference(req.user.id);
    }
    async getMyUsername(req) {
        return this.usersService.getUsernameInfo(req.user.id);
    }
    async changeMyUsername(req, body) {
        return this.usersService.changeUsername(req.user.id, body.username);
    }
    async usernameAvailable(req, username, purpose, pageId) {
        if (!purpose) {
            return this.usersService.checkUsernameAvailable(req.user.id, username);
        }
        if (purpose === 'claim_username') {
            return this.usersService.checkUsernameAvailable(req.user.id, username, 'claim_username');
        }
        if (purpose === 'invite_member') {
            return this.pagesService.lookupInviteMatch(req.user.id, username, pageId);
        }
        throw new common_1.BadRequestException('purpose must be claim_username or invite_member');
    }
    async getNotificationSettings(req) {
        return this.usersService.getNotificationSettings(req.user.id);
    }
    async updateNotificationSettings(req, body) {
        return this.usersService.updateNotificationSettings(req.user.id, body);
    }
};
exports.UsersController = UsersController;
__decorate([
    (0, common_1.Patch)('me'),
    (0, swagger_1.ApiOperation)({
        summary: 'Update my profile',
        description: 'Email/phone cannot be changed here — use `/auth/update-email/*` and `/auth/kyc/*`. `filter_preferences`: min **4**, max **30** unique filter ids (drives preferred-first order on `GET /filters`).',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                firstName: { type: 'string' },
                lastName: { type: 'string' },
                password: {
                    type: 'string',
                    description: 'Min 6; must include uppercase, lowercase, number, special char',
                },
                filter_preferences: {
                    type: 'array',
                    items: { type: 'number' },
                    minItems: 4,
                    maxItems: 30,
                    uniqueItems: true,
                    example: [1, 11, 15, 17],
                    description: 'Preferred filter category ids (min 4, max 30)',
                },
                full_name: { type: 'string' },
                father_name: { type: 'string' },
                gender: {
                    type: 'string',
                    nullable: true,
                    enum: ['Male', 'Female', 'Other'],
                    description: '`null` clears it',
                },
                date_of_birth: {
                    type: 'string',
                    format: 'date',
                    nullable: true,
                    description: '`null` clears it',
                },
                nationality: { type: 'string' },
                marital_status: {
                    type: 'string',
                    enum: ['Single', 'Married', 'Other'],
                },
                profile_photo: { type: 'string', format: 'uri' },
                alternate_phone: { type: 'string' },
                address_line1: { type: 'string' },
                address_line2: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                postal_code: { type: 'string' },
                contact_country: { type: 'string' },
                professional_summary: { type: 'string' },
                skills: { type: 'array', items: { type: 'string' } },
                technical_skills: { type: 'array', items: { type: 'string' } },
                soft_skills: { type: 'array', items: { type: 'string' } },
                linkedin_url: { type: 'string', format: 'uri' },
                github_url: { type: 'string', format: 'uri' },
                portfolio_url: { type: 'string', format: 'uri' },
                behance_url: { type: 'string', format: 'uri' },
                bank_name: { type: 'string' },
                account_number: { type: 'string' },
                iban: { type: 'string' },
                branch_name: { type: 'string' },
                swift_code: { type: 'string' },
                notes: { type: 'string' },
            },
        },
    }),
    (0, common_1.UsePipes)(new joi_validation_pipe_1.JoiValidationPipe(Joi.object({
        firstName: Joi.string().optional(),
        lastName: Joi.string().optional(),
        password: Joi.string()
            .min(6)
            .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/)
            .message('Password must include uppercase, lowercase, number, and special character')
            .optional(),
        filter_preferences: Joi.array()
            .items(Joi.number().integer().positive())
            .min(4)
            .max(30)
            .unique()
            .optional()
            .messages({
            'array.min': 'Select at least 4 filter preferences',
            'array.max': 'You can select at most 30 filter preferences',
            'array.unique': 'filter_preferences must not contain duplicates',
        }),
        full_name: Joi.string().optional(),
        father_name: Joi.string().optional(),
        gender: Joi.string()
            .valid('Male', 'Female', 'Other')
            .allow(null)
            .optional(),
        date_of_birth: Joi.date().allow(null).optional(),
        nationality: Joi.string().optional(),
        marital_status: Joi.string()
            .valid('Single', 'Married', 'Other')
            .optional(),
        profile_photo: Joi.string().uri().optional(),
        alternate_phone: Joi.string().optional(),
        address_line1: Joi.string().optional(),
        address_line2: Joi.string().optional(),
        city: Joi.string().optional(),
        state: Joi.string().optional(),
        postal_code: Joi.string().optional(),
        contact_country: Joi.string().optional(),
        professional_summary: Joi.string().optional(),
        skills: Joi.array().items(Joi.string()).optional(),
        technical_skills: Joi.array().items(Joi.string()).optional(),
        soft_skills: Joi.array().items(Joi.string()).optional(),
        linkedin_url: Joi.string().uri().optional(),
        github_url: Joi.string().uri().optional(),
        portfolio_url: Joi.string().uri().optional(),
        behance_url: Joi.string().uri().optional(),
        bank_name: Joi.string().optional(),
        account_number: Joi.string().optional(),
        iban: Joi.string().optional(),
        branch_name: Joi.string().optional(),
        swift_code: Joi.string().optional(),
        notes: Joi.string().optional(),
    }))),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateMe", null);
__decorate([
    (0, common_1.Post)('me/deletion/send-otp'),
    (0, swagger_1.ApiOperation)({
        summary: 'Send the account-deletion code',
        description: 'Sends a code to the phone on the account. Dev code is `123456`, valid for 5 minutes. Confirming does not delete the account yet: it hides the public profile and starts a 30-day recovery window.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "sendDeletionOtp", null);
__decorate([
    (0, common_1.Post)('me/deletion/confirm'),
    (0, swagger_1.ApiOperation)({
        summary: 'Confirm account deletion',
        description: [
            'Body: `{ code, transfers?: [{ pageId, userId }] }`.',
            'If you own business pages and `transfers` does not name a new owner for every one of them, the response is 409 `PAGE_OWNERSHIP_CONFLICT` with `pages`. Transfer first with `POST /pages/{pageId}/transfer-ownership`, or include the transfers here.',
            'The new owner must already be a member. The previous owner becomes a Page admin.',
            'On success the public profile is hidden immediately. `POST /users/me/deletion/cancel` restores it until `recoverableUntil` (30 days). After that the account is anonymized and cannot be restored.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['code'],
            properties: {
                code: { type: 'string', example: '123456' },
                transfers: {
                    type: 'array',
                    items: {
                        type: 'object',
                        required: ['pageId', 'userId'],
                        properties: {
                            pageId: { type: 'number' },
                            userId: { type: 'number', description: 'Existing member who becomes owner' },
                        },
                    },
                },
            },
        },
    }),
    (0, swagger_1.ApiResponse)({
        status: 409,
        description: 'The user still owns business pages',
        schema: {
            example: {
                statusCode: 409,
                error: 'Conflict',
                message: 'Transfer ownership of these pages before deleting the account',
                code: 'PAGE_OWNERSHIP_CONFLICT',
                pages: [
                    {
                        id: 4,
                        page_name: 'Acme Traders',
                        username: 'acme',
                        shareUrl: 'https://jobsloot.com/pages/4',
                    },
                ],
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(Joi.object({
        code: Joi.string().trim().required(),
        transfers: Joi.array()
            .items(Joi.object({
            pageId: Joi.number().integer().positive().required(),
            userId: Joi.number().integer().positive().required(),
        }))
            .default([]),
    })))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "confirmDeletion", null);
__decorate([
    (0, common_1.Post)('me/deletion/cancel'),
    (0, swagger_1.ApiOperation)({
        summary: 'Cancel account deletion during the 30-day recovery window',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], UsersController.prototype, "cancelDeletion", null);
__decorate([
    (0, common_1.Get)('me/preferences'),
    (0, swagger_1.ApiOperation)({ summary: 'Get my filter preferences' }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getMyPreferences", null);
__decorate([
    (0, common_1.Get)('me/username'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get my username & when I can change it',
        description: 'Username is auto-generated at registration (first + last name + random string, e.g. `alikhan_k3f9a`). The **first change is instant**; after that **once every 7 days**.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getMyUsername", null);
__decorate([
    (0, common_1.Patch)('me/username'),
    (0, swagger_1.ApiOperation)({
        summary: 'Change my username',
        description: [
            'First change is instant; after that **one change every 7 days**. A cooldown is 400 with `nextChangeAt` (ISO-8601) and `errors[].field` = `username`.',
            username_util_1.USERNAME_RULES_TEXT + '.',
            'Uniqueness is checked again on save, case-insensitive (`Ali.Khan` and `ali.khan` are the same). 409 `USERNAME_TAKEN` if another account has it. A leading `@` is ignored.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['username'],
            properties: { username: { type: 'string', example: 'ali.khan' } },
        },
    }),
    (0, common_1.UsePipes)(new joi_validation_pipe_1.JoiValidationPipe(Joi.object({
        username: Joi.string().required().messages({
            'string.empty': 'username is required',
        }),
    }))),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "changeMyUsername", null);
__decorate([
    (0, common_1.Get)('username-available'),
    (0, swagger_1.ApiOperation)({
        summary: 'Check a username, or look up someone to invite',
        description: [
            'Omit `purpose` to keep the original availability response: `{ username, valid, available, reason? }`. That response has no `match`, so it cannot enable Send.',
            '`purpose=claim_username` returns availability only: `{ username, valid, available }` plus `reason` when the format is invalid. It never returns an account id, name, or avatar.',
            '`purpose=invite_member` requires `pageId`. The caller must be allowed to invite on that page. An exact eligible user returns `{ match: { name, username, avatar } }`. Anyone else, including a member, a banned user, yourself, or a pending invite, returns `{ match: null }`. Send still rechecks the permission and eligibility.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiQuery)({ name: 'username', required: true, example: 'ali.khan' }),
    (0, swagger_1.ApiQuery)({
        name: 'purpose',
        required: false,
        enum: ['claim_username', 'invite_member'],
    }),
    (0, swagger_1.ApiQuery)({
        name: 'pageId',
        required: false,
        example: 2,
        description: 'Required when purpose is invite_member',
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('username')),
    __param(2, (0, common_1.Query)('purpose')),
    __param(3, (0, common_1.Query)('pageId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "usernameAvailable", null);
__decorate([
    (0, common_1.Get)('me/notification-settings'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get my notification settings',
        description: 'Which channels get new-job notifications (jobs in my `filter_preferences`). Defaults: `push: true`, `email: false`.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getNotificationSettings", null);
__decorate([
    (0, common_1.Patch)('me/notification-settings'),
    (0, swagger_1.ApiOperation)({
        summary: 'Update my notification settings',
        description: [
            'Send one or more channels; omitted channels keep their value.',
            '- `push`: Firebase push notification to my devices',
            '- `email`: email to my account email (an email must be set on the account)',
            '',
            'More channels can be added later without changing this shape.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                push: { type: 'boolean', example: true },
                email: { type: 'boolean', example: false },
            },
        },
    }),
    (0, common_1.UsePipes)(new joi_validation_pipe_1.JoiValidationPipe(Joi.object({
        push: Joi.boolean().optional(),
        email: Joi.boolean().optional(),
    })
        .min(1)
        .messages({ 'object.min': 'Send at least one of: push, email' }))),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateNotificationSettings", null);
exports.UsersController = UsersController = __decorate([
    (0, swagger_1.ApiTags)('Users'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        auth_service_1.AuthService,
        firebase_service_1.FirebaseService,
        pages_service_1.PagesService])
], UsersController);
//# sourceMappingURL=users.controller.js.map