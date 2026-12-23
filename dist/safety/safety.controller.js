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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafetyController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const joi_1 = __importDefault(require("joi"));
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const joi_validation_pipe_1 = require("../common/pipes/joi-validation.pipe");
const report_reasons_1 = require("./report-reasons");
const content_report_entity_1 = require("./entities/content-report.entity");
const safety_service_1 = require("./safety.service");
const reportSchema = joi_1.default.object({
    targetType: joi_1.default.string()
        .valid(...content_report_entity_1.REPORT_TARGET_TYPES)
        .required(),
    targetId: joi_1.default.number().integer().positive().required(),
    reason: joi_1.default.string()
        .valid(...report_reasons_1.REPORT_REASON_KEYS)
        .required(),
    details: joi_1.default.string().trim().max(1000).allow('', null),
});
const errorExample = {
    statusCode: 400,
    error: 'Bad Request',
    message: 'Validation failed',
    errors: [{ field: 'reason', message: 'reason must be one of the listed values' }],
};
let SafetyController = class SafetyController {
    constructor(safety) {
        this.safety = safety;
    }
    reasons() {
        return this.safety.reasons();
    }
    report(body, req) {
        return this.safety.report(req.user.id, body.targetType, body.targetId, body.reason, body.details ?? undefined);
    }
    list(req) {
        return this.safety.listBlocks(req.user.id);
    }
    blockUser(id, req) {
        return this.safety.block(req.user.id, 'user', id);
    }
    unblockUser(id, req) {
        return this.safety.unblock(req.user.id, 'user', id);
    }
    blockPage(id, req) {
        return this.safety.block(req.user.id, 'page', id);
    }
    unblockPage(id, req) {
        return this.safety.unblock(req.user.id, 'page', id);
    }
};
exports.SafetyController = SafetyController;
__decorate([
    (0, common_1.Get)('reports/reasons'),
    (0, swagger_1.ApiOperation)({
        summary: 'Predefined report reasons',
        description: 'Public. Send one `key` as `reason` on `POST /reports`. `details` is optional for every reason.',
    }),
    (0, swagger_1.ApiOkResponse)({
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            key: { type: 'string', example: 'spam' },
                            label: { type: 'string', example: 'Spam' },
                            description: { type: 'string' },
                        },
                    },
                },
            },
        },
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "reasons", null);
__decorate([
    (0, common_1.Post)('reports'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({
        summary: 'Report a job, profile, page, post, reel, comment, or chat message',
        description: 'JWT required. `reason` must be a key from `GET /reports/reasons`. `details` is optional, max 1000 characters. Reporting the same item again returns the original report with `duplicate: true`. You cannot report yourself, your own page, job, post, reel, comment, or message.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['targetType', 'targetId', 'reason'],
            properties: {
                targetType: { type: 'string', enum: [...content_report_entity_1.REPORT_TARGET_TYPES] },
                targetId: { type: 'number', example: 12 },
                reason: { type: 'string', enum: [...report_reasons_1.REPORT_REASON_KEYS], example: 'spam' },
                details: {
                    type: 'string',
                    nullable: true,
                    example: 'This job asks applicants to pay a fee.',
                },
            },
        },
    }),
    (0, swagger_1.ApiOkResponse)({
        schema: {
            type: 'object',
            properties: {
                id: { type: 'number' },
                targetType: { type: 'string' },
                targetId: { type: 'number' },
                reason: { type: 'string' },
                details: { type: 'string', nullable: true },
                status: { type: 'string', example: 'open' },
                createdAt: { type: 'string', format: 'date-time' },
                duplicate: { type: 'boolean' },
            },
        },
    }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: errorExample } }),
    (0, swagger_1.ApiResponse)({
        status: 401,
        schema: {
            example: {
                statusCode: 401,
                error: 'Unauthorized',
                message: 'Missing or invalid Authorization header',
            },
        },
    }),
    (0, swagger_1.ApiResponse)({
        status: 403,
        schema: {
            example: {
                statusCode: 403,
                error: 'Forbidden',
                message: 'You can only report a message from a chat you are in',
            },
        },
    }),
    __param(0, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(reportSchema))),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "report", null);
__decorate([
    (0, common_1.Get)('users/me/blocks'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({
        summary: 'People and pages I blocked',
        description: 'Account-level blocks. `GET /chat/blocks` remains the chat-only list and does not include pages.',
    }),
    (0, swagger_1.ApiOkResponse)({
        schema: {
            type: 'object',
            properties: {
                users: { type: 'array', items: { type: 'object' } },
                pages: { type: 'array', items: { type: 'object' } },
            },
        },
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('users/:id/block'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({
        summary: 'Block a user',
        description: 'Idempotent. Also stops chat with that person and unfollows them. This is separate from `POST /chat/blocks/:userId`.',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "blockUser", null);
__decorate([
    (0, common_1.Delete)('users/:id/block'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Unblock a user' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "unblockUser", null);
__decorate([
    (0, common_1.Post)('pages/:id/block'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({
        summary: 'Block a business page',
        description: 'Idempotent. Unfollows the page. You cannot block a page you own.',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "blockPage", null);
__decorate([
    (0, common_1.Delete)('pages/:id/block'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, swagger_1.ApiOperation)({ summary: 'Unblock a business page' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "unblockPage", null);
exports.SafetyController = SafetyController = __decorate([
    (0, swagger_1.ApiTags)('Safety'),
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [safety_service_1.SafetyService])
], SafetyController);
//# sourceMappingURL=safety.controller.js.map