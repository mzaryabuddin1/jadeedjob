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
exports.PagesController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const swagger_1 = require("@nestjs/swagger");
const multer_1 = require("multer");
const path_1 = require("path");
const joi_1 = __importDefault(require("joi"));
const pages_service_1 = require("./pages.service");
const page_invitations_service_1 = require("./page-invitations.service");
const page_verification_service_1 = require("./page-verification.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const joi_validation_pipe_1 = require("../common/pipes/joi-validation.pipe");
const str = (max) => joi_1.default.string().trim().max(max).allow('');
const url = (max = 500) => joi_1.default.string().trim().max(max).uri({ scheme: ['http', 'https'] }).allow('');
const usernameMessages = {
    'string.pattern.base': 'Username must be letters and numbers, optionally separated by single hyphens.',
    'string.max': 'Username must be 40 characters or less.',
    'string.empty': 'Username is required.',
    'any.required': 'Username is required. It is not generated from the business name.',
};
const usernameRule = joi_1.default.string()
    .trim()
    .lowercase()
    .max(40)
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .messages(usernameMessages);
const createFields = {
    page_logo: str(500),
    industry_type: str(100),
    city: str(100),
    cityId: joi_1.default.number().integer().positive().allow(null),
    page_description: joi_1.default.string().max(5000).allow(''),
    official_phone: str(40),
    official_email: joi_1.default.string().trim().email().allow(''),
    website_url: url(),
    address_line1: str(200),
    state: str(100),
    country: str(100),
    google_maps_link: str(500),
};
const editOnlyFields = {
    founded_year: joi_1.default.number().integer().min(0).allow(null),
    number_of_employees: joi_1.default.number().integer().min(0).allow(null),
    certifications: joi_1.default.array().items(joi_1.default.string().trim().max(200)).max(50),
    address_line2: str(200),
    postal_code: str(20),
    linkedin_page_url: url(500),
    facebook_page_url: url(500),
    instagram_page_url: url(500),
    twitter_page_url: url(500),
    youtube_channel_url: url(500),
};
const createPageSchema = joi_1.default.object({
    page_name: joi_1.default.string().trim().min(2).max(120).required(),
    username: usernameRule.required(),
    ...createFields,
});
const updatePageSchema = joi_1.default.object({
    page_name: joi_1.default.string().trim().min(2).max(120).messages({
        'string.empty': 'Business name cannot be cleared.',
        'string.min': 'Business name cannot be cleared.',
    }),
    username: usernameRule.messages({
        ...usernameMessages,
        'string.empty': 'Page username cannot be cleared.',
    }),
    ...createFields,
    ...editOnlyFields,
}).min(1);
const contentGrant = joi_1.default.string().valid('profile', 'text', 'photos', 'videos', 'comment_as_page');
const inviteSchema = joi_1.default.object({
    userId: joi_1.default.number().integer().positive(),
    username: joi_1.default.string().trim(),
    role: joi_1.default.string().valid('admin', 'editor', 'content_manager').required(),
    grants: joi_1.default.array().items(contentGrant).unique(),
})
    .or('userId', 'username')
    .messages({ 'object.missing': 'Send userId or username of the person' });
const roleSchema = joi_1.default.object({
    role: joi_1.default.string().valid('admin', 'editor', 'content_manager').required(),
    grants: joi_1.default.array().items(contentGrant).unique(),
});
const usernameTakenResponse = {
    status: 409,
    description: 'Page username is already taken',
    schema: {
        type: 'object',
        properties: {
            code: { type: 'string', example: 'PAGE_USERNAME_TAKEN' },
            field: { type: 'string', example: 'username' },
            message: {
                type: 'string',
                example: 'That page username is already taken.',
            },
        },
    },
};
const createExample = {
    page_name: 'Symmetry Group',
    username: 'symmetry-group',
    page_logo: 'https://cdn.example.com/pages/symmetry-group.png',
    industry_type: 'Construction',
    city: 'Lahore',
    page_description: 'We build and renovate homes and offices in Lahore.',
    official_phone: '+923001234567',
    official_email: 'hello@example.com',
    website_url: 'https://example.com',
    address_line1: 'Shop 12, Main Market, Gulberg',
    state: 'Punjab',
    country: 'Pakistan',
    google_maps_link: 'https://www.google.com/maps/search/?api=1&query=Main+Market+Gulberg+Lahore',
};
const editExample = {
    ...createExample,
    founded_year: 2018,
    number_of_employees: 12,
    certifications: ['Electrical safety training'],
    address_line2: 'First floor',
    postal_code: '05400',
    linkedin_page_url: 'https://www.linkedin.com/company/example',
    facebook_page_url: 'https://www.facebook.com/example',
    instagram_page_url: 'https://www.instagram.com/example',
    twitter_page_url: 'https://x.com/example',
    youtube_channel_url: 'https://www.youtube.com/@example',
};
const legalDetailsExample = {
    business_name: 'Symmetry Group Private Limited',
    page_type: 'Private limited company',
    business_registration_number: 'REG-EXAMPLE-001',
    registration_authority: 'Example registration authority',
    tax_identification_number: 'TAX-EXAMPLE-001',
    representative_name: 'Sara Khan',
    representative_designation: 'Director',
    representative_email: 'representative@example.com',
    representative_phone: '+923001234568',
};
const createProperties = {
    page_name: { type: 'string', example: createExample.page_name },
    username: {
        type: 'string',
        example: createExample.username,
        description: 'Required. Letters and numbers, optionally separated by single hyphens. Unique across pages, case-insensitively. Not generated from the name.',
    },
    page_logo: {
        type: 'string',
        example: createExample.page_logo,
        description: 'Optional. Upload with POST /files/upload first, then send the returned fileUrl.',
    },
    industry_type: {
        type: 'string',
        example: createExample.industry_type,
        description: 'Optional. First screen.',
    },
    city: {
        type: 'string',
        example: createExample.city,
        description: 'Optional. City name. Still accepted on its own. If `cityId` is also sent, the stored name comes from that city.',
    },
    cityId: {
        type: 'number',
        nullable: true,
        example: 12,
        description: 'Optional. Id from `GET /cities`. Sets `city` to that city name. Send `null` on PATCH to clear the id.',
    },
    page_description: {
        type: 'string',
        example: createExample.page_description,
        description: 'Optional.',
    },
    official_phone: {
        type: 'string',
        example: createExample.official_phone,
        description: 'Optional.',
    },
    official_email: {
        type: 'string',
        example: createExample.official_email,
        description: 'Optional.',
    },
    website_url: {
        type: 'string',
        example: createExample.website_url,
        description: 'Optional.',
    },
    address_line1: {
        type: 'string',
        example: createExample.address_line1,
        description: 'Optional.',
    },
    state: {
        type: 'string',
        example: createExample.state,
        description: 'Optional.',
    },
    country: {
        type: 'string',
        example: createExample.country,
        description: 'Optional.',
    },
    google_maps_link: {
        type: 'string',
        example: createExample.google_maps_link,
        description: 'Optional.',
    },
};
const editProperties = {
    ...createProperties,
    founded_year: {
        type: 'number',
        example: editExample.founded_year,
        description: 'Optional. Edit only. Nonnegative integer. Send null to clear.',
    },
    number_of_employees: {
        type: 'number',
        example: editExample.number_of_employees,
        description: 'Optional. Edit only. Nonnegative integer. Send null to clear.',
    },
    certifications: {
        type: 'array',
        items: { type: 'string' },
        example: editExample.certifications,
        description: 'Optional. Edit only. Send [] to clear.',
    },
    address_line2: {
        type: 'string',
        example: editExample.address_line2,
        description: 'Optional. Edit only.',
    },
    postal_code: {
        type: 'string',
        example: editExample.postal_code,
        description: 'Optional. Edit only. String, not a number.',
    },
    linkedin_page_url: {
        type: 'string',
        example: editExample.linkedin_page_url,
        description: 'Optional. Edit only.',
    },
    facebook_page_url: {
        type: 'string',
        example: editExample.facebook_page_url,
        description: 'Optional. Edit only.',
    },
    instagram_page_url: {
        type: 'string',
        example: editExample.instagram_page_url,
        description: 'Optional. Edit only.',
    },
    twitter_page_url: {
        type: 'string',
        example: editExample.twitter_page_url,
        description: 'Optional. Edit only.',
    },
    youtube_channel_url: {
        type: 'string',
        example: editExample.youtube_channel_url,
        description: 'Optional. Edit only.',
    },
};
const legalDetailsProperties = {
    business_name: {
        type: 'string',
        example: legalDetailsExample.business_name,
    },
    page_type: { type: 'string', example: legalDetailsExample.page_type },
    business_registration_number: {
        type: 'string',
        example: legalDetailsExample.business_registration_number,
    },
    registration_authority: {
        type: 'string',
        example: legalDetailsExample.registration_authority,
    },
    tax_identification_number: {
        type: 'string',
        example: legalDetailsExample.tax_identification_number,
    },
    representative_name: {
        type: 'string',
        example: legalDetailsExample.representative_name,
    },
    representative_designation: {
        type: 'string',
        example: legalDetailsExample.representative_designation,
    },
    representative_email: {
        type: 'string',
        example: legalDetailsExample.representative_email,
    },
    representative_phone: {
        type: 'string',
        example: legalDetailsExample.representative_phone,
    },
};
const pageViewProperties = {
    id: { type: 'number', example: 42 },
    page_name: { type: 'string', example: createExample.page_name },
    username: { type: 'string', nullable: true, example: createExample.username },
    page_logo: { type: 'string', nullable: true, example: createExample.page_logo },
    industry_type: {
        type: 'string',
        nullable: true,
        example: createExample.industry_type,
    },
    city: { type: 'string', nullable: true, example: createExample.city },
    cityId: { type: 'number', nullable: true, example: 12 },
    page_description: {
        type: 'string',
        nullable: true,
        example: createExample.page_description,
    },
    official_phone: {
        type: 'string',
        nullable: true,
        example: createExample.official_phone,
    },
    official_email: {
        type: 'string',
        nullable: true,
        example: createExample.official_email,
    },
    website_url: {
        type: 'string',
        nullable: true,
        example: createExample.website_url,
    },
    address_line1: {
        type: 'string',
        nullable: true,
        example: createExample.address_line1,
    },
    address_line2: {
        type: 'string',
        nullable: true,
        example: editExample.address_line2,
    },
    state: { type: 'string', nullable: true, example: createExample.state },
    country: { type: 'string', nullable: true, example: createExample.country },
    postal_code: {
        type: 'string',
        nullable: true,
        example: editExample.postal_code,
    },
    google_maps_link: {
        type: 'string',
        nullable: true,
        example: createExample.google_maps_link,
    },
    founded_year: {
        type: 'number',
        nullable: true,
        example: editExample.founded_year,
    },
    number_of_employees: {
        type: 'number',
        nullable: true,
        example: editExample.number_of_employees,
    },
    certifications: {
        type: 'array',
        nullable: true,
        items: { type: 'string' },
        example: editExample.certifications,
    },
    linkedin_page_url: {
        type: 'string',
        nullable: true,
        example: editExample.linkedin_page_url,
    },
    facebook_page_url: {
        type: 'string',
        nullable: true,
        example: editExample.facebook_page_url,
    },
    instagram_page_url: {
        type: 'string',
        nullable: true,
        example: editExample.instagram_page_url,
    },
    twitter_page_url: {
        type: 'string',
        nullable: true,
        example: editExample.twitter_page_url,
    },
    youtube_channel_url: {
        type: 'string',
        nullable: true,
        example: editExample.youtube_channel_url,
    },
    is_verified: { type: 'boolean', example: false },
    verification_status: {
        type: 'string',
        example: 'none',
        description: 'Shown to the owner and admins. none, pending, verified, or rejected.',
    },
    myRole: {
        type: 'string',
        nullable: true,
        example: 'owner',
        description: 'owner, admin (Page admin), editor (Hiring manager), content_manager, or null.',
    },
    roleLabel: {
        type: 'string',
        nullable: true,
        example: 'Owner',
    },
    permissions: {
        type: 'array',
        items: { type: 'string' },
        description: 'Effective permissions for the caller, including content.profile, content.text, content.photos, content.videos, and content.comment_as_page.',
    },
    contentGrants: {
        type: 'array',
        items: { type: 'string' },
        example: ['profile', 'text', 'photos', 'videos', 'comment_as_page'],
    },
    contentAccessVersion: {
        type: 'number',
        example: 2,
        description: 'Present for a manager once content grants are enforced. Omitted for the public.',
    },
};
const pageDataResponse = (status, description) => ({
    status,
    description,
    schema: {
        type: 'object',
        properties: {
            message: { type: 'string', example: 'Page created successfully' },
            data: { type: 'object', properties: pageViewProperties },
        },
    },
});
const verificationUpload = {
    storage: (0, multer_1.diskStorage)({
        destination: page_verification_service_1.PRIVATE_UPLOAD_DIR,
        filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${(0, path_1.extname)(file.originalname).toLowerCase()}`),
    }),
    fileFilter: (_req, file, cb) => {
        if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.mimetype)) {
            return cb(new common_1.BadRequestException('Only PDF, JPG, PNG or WEBP files are allowed'), false);
        }
        cb(null, true);
    },
    limits: { files: 5, fileSize: 10 * 1024 * 1024 },
};
let PagesController = class PagesController {
    constructor(pagesService, invitations, verification) {
        this.pagesService = pagesService;
        this.invitations = invitations;
        this.verification = verification;
    }
    roles() {
        return this.pagesService.getRoles();
    }
    myInvitations(req) {
        return this.invitations.listMine(req.user.id);
    }
    acceptInvitation(invitationId, req) {
        return this.invitations.accept(invitationId, req.user.id);
    }
    declineInvitation(invitationId, req) {
        return this.invitations.decline(invitationId, req.user.id);
    }
    usernameAvailability(username) {
        return this.pagesService.usernameAvailability(username);
    }
    createPage(body, req) {
        return this.pagesService.createPage(body, req.user.id);
    }
    getPages(query, req) {
        return this.pagesService.getPages(query, req.user.id);
    }
    getPageById(id, req) {
        return this.pagesService.getPageById(id, req.user.id);
    }
    updatePage(id, body, req) {
        return this.pagesService.updatePage(id, body, req.user.id);
    }
    deletePage(id, req) {
        return this.pagesService.deletePage(id, req.user.id);
    }
    members(pageId, req) {
        return this.pagesService.listMembers(pageId, req.user.id);
    }
    addMember(pageId, body, req) {
        return this.invitations.invite(pageId, req.user.id, body, body.role);
    }
    changeMemberRole(pageId, userId, body, req) {
        return this.pagesService.changeMemberRole(pageId, userId, body.role, body.grants, req.user.id);
    }
    leave(pageId, req) {
        return this.pagesService.leavePage(pageId, req.user.id);
    }
    transferOwnership(pageId, body, req) {
        return this.pagesService.transferOwnership(pageId, req.user.id, body.userId);
    }
    removeMember(pageId, userId, req) {
        return this.pagesService.removeMember(pageId, userId, req.user.id);
    }
    invite(pageId, body, req) {
        return this.invitations.invite(pageId, req.user.id, body, body.role);
    }
    pageInvitations(pageId, req) {
        return this.invitations.listForPage(pageId, req.user.id);
    }
    cancelInvitation(pageId, invitationId, req) {
        return this.invitations.cancel(pageId, invitationId, req.user.id);
    }
    async submitVerification(pageId, files, body, req) {
        const uploaded = files ?? [];
        try {
            const { page } = await this.pagesService.requirePermission(pageId, req.user.id, 'verification.submit', 'request verification');
            return await this.verification.submit(page, req.user.id, uploaded, body);
        }
        catch (err) {
            await this.verification.discardUploads(uploaded);
            throw err;
        }
    }
    async verificationStatus(pageId, req) {
        const { page } = await this.pagesService.requirePermission(pageId, req.user.id, 'verification.view', 'see the verification status');
        return this.verification.getStatus(page);
    }
};
exports.PagesController = PagesController;
__decorate([
    (0, common_1.Get)('roles'),
    (0, swagger_1.ApiOperation)({
        summary: 'Page roles and what each can do',
        description: 'Owner, Page admin, Hiring manager (`editor`), and Content manager. Content grants are chosen on the invitation and apply on acceptance. `contentAccessVersion` is 2.',
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "roles", null);
__decorate([
    (0, common_1.Get)('invitations/me'),
    (0, swagger_1.ApiOperation)({
        summary: 'My pending page invitations',
        description: 'Invitations other pages sent me. Accept or decline each one.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "myInvitations", null);
__decorate([
    (0, common_1.Post)('invitations/:invitationId/accept'),
    (0, swagger_1.ApiOperation)({
        summary: 'Accept a page invitation (only the invited user can)',
        description: 'This is what grants the access: the user becomes a member with the invited role and the grants stored on the invitation. The inviter gets a notification.',
    }),
    __param(0, (0, common_1.Param)('invitationId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "acceptInvitation", null);
__decorate([
    (0, common_1.Post)('invitations/:invitationId/decline'),
    (0, swagger_1.ApiOperation)({ summary: 'Decline a page invitation' }),
    __param(0, (0, common_1.Param)('invitationId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "declineInvitation", null);
__decorate([
    (0, common_1.Get)('username-availability'),
    (0, swagger_1.ApiOperation)({
        summary: 'Check if a page username is free',
        description: 'Call after a short typing pause. `available: false` means the user must pick another username. The server does not assign a variation.',
    }),
    (0, swagger_1.ApiQuery)({ name: 'username', required: true, example: 'symmetry-group' }),
    __param(0, (0, common_1.Query)('username')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "usernameAvailability", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({
        summary: 'Create a business page',
        description: [
            'The creator becomes the **owner**. One flat JSON body.',
            '',
            '**Required (only these two):** `page_name`, `username`.',
            'A red * in Schema means required. Every other field in the body is optional and can be left out.',
            '',
            '**Optional, first screen:** `page_logo`, `industry_type`, `city`, `cityId`.',
            '**Optional, expanded:** `page_description`, `official_phone`, `official_email`, `website_url`, `address_line1`, `state`, `country`, `google_maps_link`.',
            '',
            'Logo: `POST /files/upload` first, then send `fileUrl` as `page_logo`.',
            'Username is not generated from the name. Older name-only clients must send `username` too.',
            'Founded year, employees, certifications, postal code, and social links are not on create. Use PATCH.',
            'Registration, tax, and representative details are not on create. Use POST /pages/{pageId}/verification.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        description: 'Required: page_name, username. All other keys below are optional. The full example includes them so the names are visible; omit any you do not have.',
        schema: {
            type: 'object',
            required: ['page_name', 'username'],
            properties: createProperties,
        },
        examples: {
            allFields: {
                summary: 'Full body — only name and username are required',
                description: 'page_logo, industry, city, description, phone, email, website, address, state, country, and maps link are optional. Leave out any you do not have.',
                value: createExample,
            },
            requiredOnly: {
                summary: 'Required fields only',
                value: {
                    page_name: 'Symmetry Group',
                    username: 'symmetry-group',
                },
            },
        },
    }),
    (0, swagger_1.ApiResponse)(pageDataResponse(201, 'Created page, including every saved profile field')),
    (0, swagger_1.ApiResponse)(usernameTakenResponse),
    __param(0, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(createPageSchema))),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "createPage", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({
        summary: 'List / search pages',
        description: 'Public profile fields only (+ `is_verified`). Each item has the caller’s effective `permissions` and `contentGrants`. `mine=true` is the managed-page list and includes `contentAccessVersion: 2` for every page the caller manages.',
    }),
    (0, swagger_1.ApiQuery)({ name: 'search', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'mine', required: false, type: Boolean }),
    (0, swagger_1.ApiQuery)({ name: 'verified', required: false, type: Boolean }),
    (0, swagger_1.ApiQuery)({ name: 'page', required: false, example: 1 }),
    (0, swagger_1.ApiQuery)({
        name: 'limit',
        required: false,
        example: 20,
        description: 'max 50',
    }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Each page includes the public profile fields.',
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'array',
                    items: { type: 'object', properties: pageViewProperties },
                },
                total: { type: 'number', example: 1 },
                totalPages: { type: 'number', example: 1 },
                currentPage: { type: 'number', example: 1 },
            },
        },
    }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "getPages", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get a page',
        description: "Public profile for everybody, including `is_verified`. Owner/admin also get `verification_status`. A profile grant can change the description and logo only. Tax IDs, representative details, and verification documents are never included. Includes the caller's effective `permissions`, `contentGrants`, and `contentAccessVersion: 2` when they manage the page.",
    }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'The page profile. Open Schema to see every field.',
        schema: { type: 'object', properties: pageViewProperties },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "getPageById", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit a page',
        description: [
            'Owner and Page admin can change every field. A `profile` grant can change `page_description` and `page_logo` only.',
            'Nothing in this body is required. Send only the fields that changed. Omitted fields stay as they are.',
            '',
            '**Same fields as create:** `page_name`, `username`, `page_logo`, `industry_type`, `city`, `cityId`, `page_description`, `official_phone`, `official_email`, `website_url`, `address_line1`, `state`, `country`, `google_maps_link`.',
            '`cityId` is an id from `GET /cities`. Sending it also stores that city name in `city`. A city-name string still works without `cityId`; sending only the name clears `cityId`. Clear `cityId` with `null`. Clear `city` with `""`, which also clears `cityId`.',
            '`page_name` and `username` cannot be cleared.',
            '',
            '**Optional, edit only:** `founded_year`, `number_of_employees`, `certifications`, `address_line2`, `postal_code`, `linkedin_page_url`, `facebook_page_url`, `instagram_page_url`, `twitter_page_url`, `youtube_channel_url`.',
            '',
            'Clear optional text with `""`. Clear `certifications` with `[]`. Clear `founded_year` or `number_of_employees` with `null`.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        schema: { type: 'object', properties: editProperties },
        examples: {
            allFields: {
                summary: 'Every editable field',
                description: 'Send only the fields that changed. Create fields and these extra fields are all listed here.',
                value: editExample,
            },
        },
    }),
    (0, swagger_1.ApiResponse)(pageDataResponse(200, 'Updated page')),
    (0, swagger_1.ApiResponse)(usernameTakenResponse),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(updatePageSchema))),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "updatePage", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Delete a page (owner only)',
        description: "The page's jobs are kept, closed (`status: closed`, `isActive: false`), and become personal jobs of their poster. Members, invitations, verification documents and page ratings are removed.",
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "deletePage", null);
__decorate([
    (0, common_1.Get)(':pageId/members'),
    (0, swagger_1.ApiOperation)({
        summary: 'Members of a page (any member)',
        description: 'Owner first, then Page admins, Hiring managers, and Content managers. Each row has `roleLabel` and the effective `grants`.',
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "members", null);
__decorate([
    (0, common_1.Post)(':pageId/members'),
    (0, swagger_1.ApiOperation)({
        summary: 'Give someone access (sends an invitation)',
        description: '**Deprecated alias of `POST /pages/:pageId/invitations`.** Nobody is added directly: the user gets an invitation and must accept it.',
        deprecated: true,
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['role'],
            properties: {
                userId: { type: 'number', example: 2 },
                username: { type: 'string', example: 'alikhan_k3f9a' },
                role: {
                    type: 'string',
                    enum: ['admin', 'editor', 'content_manager'],
                    example: 'content_manager',
                },
                grants: {
                    type: 'array',
                    items: {
                        type: 'string',
                        enum: ['profile', 'text', 'photos', 'videos', 'comment_as_page'],
                    },
                    example: ['text', 'photos'],
                    description: 'Required for content_manager. A Hiring manager may only receive comment_as_page. Stored now and applied when the invitation is accepted.',
                },
            },
        },
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(inviteSchema))),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "addMember", null);
__decorate([
    (0, common_1.Patch)(':pageId/members/:userId/role'),
    (0, swagger_1.ApiOperation)({
        summary: "Change a member's role",
        description: 'The owner can assign Page admin, Hiring manager, or Content manager. A Page admin can assign Hiring manager or Content manager only. Send `grants` for a Content manager. The owner role cannot be changed.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['role'],
            properties: {
                role: {
                    type: 'string',
                    enum: ['admin', 'editor', 'content_manager'],
                    example: 'content_manager',
                },
                grants: {
                    type: 'array',
                    items: {
                        type: 'string',
                        enum: ['profile', 'text', 'photos', 'videos', 'comment_as_page'],
                    },
                    example: ['photos', 'videos'],
                },
            },
        },
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Param)('userId', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(roleSchema))),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "changeMemberRole", null);
__decorate([
    (0, common_1.Delete)(':pageId/members/me'),
    (0, swagger_1.ApiOperation)({
        summary: 'Leave a page',
        description: 'Any member except the owner. The owner transfers ownership first (`POST /pages/{pageId}/transfer-ownership`).',
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "leave", null);
__decorate([
    (0, common_1.Post)(':pageId/transfer-ownership'),
    (0, swagger_1.ApiOperation)({
        summary: 'Transfer page ownership',
        description: 'Owner only. `userId` must already be a member. They become the owner and you stay as Page admin. Required before account deletion when you own this page. The public link stays `https://jobsloot.com/pages/{id}`.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['userId'],
            properties: { userId: { type: 'number', example: 35 } },
        },
    }),
    (0, swagger_1.ApiResponse)({
        status: 400,
        schema: {
            example: {
                statusCode: 400,
                message: 'Validation failed',
                errors: [
                    {
                        field: 'userId',
                        message: 'The new owner must already be a member of this page',
                    },
                ],
            },
        },
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(joi_1.default.object({ userId: joi_1.default.number().integer().positive().required() })))),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "transferOwnership", null);
__decorate([
    (0, common_1.Delete)(':pageId/members/:userId'),
    (0, swagger_1.ApiOperation)({
        summary: 'Remove a member',
        description: 'The owner removes anyone except themself. A Page admin removes Hiring managers and Content managers only.',
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Param)('userId', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "removeMember", null);
__decorate([
    (0, common_1.Post)(':pageId/invitations'),
    (0, swagger_1.ApiOperation)({
        summary: 'Invite someone to the page',
        description: [
            'Send `userId` **or** `username`, the `role`, and `grants` when the role needs them.',
            'Grants are saved on the invitation and copied to the member only when they accept. The permission and eligibility are checked again here.',
            'Only the owner can invite a Page admin. An owner or Page admin can invite a Hiring manager (`editor`) or a Content manager. A Content manager needs at least one grant. A Hiring manager may only be given `comment_as_page`.',
            'Invitations expire after 7 days.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['role'],
            properties: {
                userId: { type: 'number', example: 2 },
                username: { type: 'string', example: 'alikhan_k3f9a' },
                role: {
                    type: 'string',
                    enum: ['admin', 'editor', 'content_manager'],
                    example: 'editor',
                    description: 'editor is displayed as Hiring manager',
                },
                grants: {
                    type: 'array',
                    items: {
                        type: 'string',
                        enum: ['profile', 'text', 'photos', 'videos', 'comment_as_page'],
                    },
                    example: ['comment_as_page'],
                },
            },
        },
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(inviteSchema))),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "invite", null);
__decorate([
    (0, common_1.Get)(':pageId/invitations'),
    (0, swagger_1.ApiOperation)({
        summary: 'Pending invitations of a page (owner / admin)',
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "pageInvitations", null);
__decorate([
    (0, common_1.Delete)(':pageId/invitations/:invitationId'),
    (0, swagger_1.ApiOperation)({
        summary: 'Cancel a pending invitation',
        description: 'Owner cancels any. A Page admin cancels Hiring manager and Content manager invitations only.',
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Param)('invitationId', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, Object]),
    __metadata("design:returntype", void 0)
], PagesController.prototype, "cancelInvitation", null);
__decorate([
    (0, common_1.Post)(':pageId/verification'),
    (0, swagger_1.ApiOperation)({
        summary: 'Submit private business verification',
        description: [
            'Owner or admin. Multipart: repeat `documents` once per file (1-5 files, PDF/JPEG/PNG/WebP, 10 MB each).',
            'Document category is not required. `documentTypes` from older clients is ignored.',
            'Optional `notes` is free text for the reviewer.',
            'Optional `legal_details` is a JSON string. Every key is optional: business_name, page_type, business_registration_number, registration_authority, tax_identification_number, representative_name, representative_designation, representative_email, representative_phone.',
            'Documents, notes, tax identifiers, and representative details are not returned by public page endpoints.',
        ].join('\n'),
    }),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['documents'],
            properties: {
                documents: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                    minItems: 1,
                    maxItems: 5,
                },
                notes: { type: 'string' },
                legal_details: {
                    type: 'string',
                    description: 'Optional JSON string. Every key is optional: business_name, page_type, business_registration_number, registration_authority, tax_identification_number, representative_name, representative_designation, representative_email, representative_phone.',
                    example: JSON.stringify(legalDetailsExample),
                },
            },
        },
    }),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('documents', 5, verificationUpload)),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.UploadedFiles)()),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Array, Object, Object]),
    __metadata("design:returntype", Promise)
], PagesController.prototype, "submitVerification", null);
__decorate([
    (0, common_1.Get)(':pageId/verification'),
    (0, swagger_1.ApiOperation)({
        summary: 'Verification status of a page (owner / admin)',
        description: '`status`: none / pending / verified / rejected. Latest request includes notes, legal_details, and document names. These are not on the public page.',
    }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        schema: {
            type: 'object',
            properties: {
                is_verified: { type: 'boolean', example: false },
                status: { type: 'string', example: 'pending' },
                latest: {
                    type: 'object',
                    nullable: true,
                    properties: {
                        id: { type: 'number', example: 1 },
                        status: { type: 'string', example: 'pending' },
                        notes: { type: 'string', nullable: true, example: 'Registered example' },
                        legal_details: {
                            type: 'object',
                            nullable: true,
                            properties: legalDetailsProperties,
                        },
                        documents: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    type: { type: 'string', example: 'other' },
                                    name: { type: 'string', example: 'licence.png' },
                                    size: { type: 'number', example: 12000 },
                                },
                            },
                        },
                    },
                },
            },
        },
    }),
    __param(0, (0, common_1.Param)('pageId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", Promise)
], PagesController.prototype, "verificationStatus", null);
exports.PagesController = PagesController = __decorate([
    (0, swagger_1.ApiTags)('Pages'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('pages'),
    __metadata("design:paramtypes", [pages_service_1.PagesService,
        page_invitations_service_1.PageInvitationsService,
        page_verification_service_1.PageVerificationService])
], PagesController);
//# sourceMappingURL=pages.controller.js.map