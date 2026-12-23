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
exports.ProfileController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const joi_1 = __importDefault(require("joi"));
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const joi_validation_pipe_1 = require("../common/pipes/joi-validation.pipe");
const user_language_entity_1 = require("../users/entities/user-language.entity");
const profile_service_1 = require("./profile.service");
const str = (max) => joi_1.default.string().trim().max(max);
const url = () => joi_1.default.string().trim().uri().max(500);
const year = () => joi_1.default.string()
    .pattern(/^\d{4}$/)
    .messages({ 'string.pattern.base': 'must be a 4-digit year' });
const profileSchema = joi_1.default.object({
    headline: str(220).allow('', null),
    about: joi_1.default.string().trim().max(3000).allow('', null),
    profile_photo: url().allow('', null),
    cover_photo: url().allow('', null),
    full_name: str(150).allow(null),
    city: str(100).allow(null),
    state: str(100).allow(null),
    contact_country: str(100).allow(null),
    skills: joi_1.default.array().items(str(50)).max(50).allow(null),
    technical_skills: joi_1.default.array().items(str(50)).max(50).allow(null),
    soft_skills: joi_1.default.array().items(str(50)).max(50).allow(null),
    linkedin_url: url().allow('', null),
    github_url: url().allow('', null),
    portfolio_url: url().allow('', null),
    behance_url: url().allow('', null),
    facebook_url: url().allow('', null),
    instagram_url: url().allow('', null),
    twitter_url: url().allow('', null),
    youtube_url: url().allow('', null),
    open_to_work: joi_1.default.boolean(),
}).min(1);
const EMPLOYMENT_TYPES = [
    'full-time',
    'part-time',
    'contract',
    'temporary',
    'freelance',
    'internship',
    'self-employed',
];
const experienceFields = {
    company_name: str(150),
    pageId: joi_1.default.number().integer().positive().allow(null),
    designation: str(150),
    department: str(100).allow(null, ''),
    employment_type: joi_1.default.string()
        .valid(...EMPLOYMENT_TYPES)
        .allow(null, ''),
    location: str(150).allow(null, ''),
    from_date: joi_1.default.date(),
    to_date: joi_1.default.date().allow(null),
    currently_working: joi_1.default.boolean(),
    key_responsibilities: joi_1.default.string().trim().max(3000).allow('', null),
    experience_certificate: url().allow('', null),
};
const experienceCreate = joi_1.default.object({
    ...experienceFields,
    designation: str(150).required(),
    from_date: joi_1.default.date().required(),
});
const experienceUpdate = joi_1.default.object(experienceFields).min(1);
const educationFields = {
    institution_name: str(200),
    highest_qualification: str(150).allow(null, ''),
    field_of_study: str(150).allow(null, ''),
    start_year: year().allow(null, ''),
    graduation_year: joi_1.default.string().trim().max(10).allow(null, ''),
    gpa_or_grade: str(30).allow(null, ''),
    description: joi_1.default.string().trim().max(2000).allow(null, ''),
    degree_document: url().allow('', null),
};
const educationCreate = joi_1.default.object({
    ...educationFields,
    institution_name: str(200).required(),
});
const educationUpdate = joi_1.default.object(educationFields).min(1);
const certificationFields = {
    certification_name: str(200),
    issuing_institution: str(200).allow(null, ''),
    certification_date: joi_1.default.date().allow(null),
    expiry_date: joi_1.default.date().allow(null),
    credential_id: str(100).allow(null, ''),
    credential_url: url().allow('', null),
    certificate_file: url().allow('', null),
};
const certificationCreate = joi_1.default.object({
    ...certificationFields,
    certification_name: str(200).required(),
});
const certificationUpdate = joi_1.default.object(certificationFields).min(1);
const languageName = () => joi_1.default.string().trim().min(2).max(60);
const languageLevel = () => joi_1.default.string().valid(...user_language_entity_1.LANGUAGE_LEVELS);
const languageCreate = joi_1.default.object({
    language_name: languageName().required(),
    proficiency: languageLevel().required(),
});
const languageUpdate = joi_1.default.object({
    language_name: languageName(),
    proficiency: languageLevel(),
}).min(1);
const body = (schema) => (0, common_1.Body)(new joi_validation_pipe_1.JoiValidationPipe(schema));
const fieldErrorExample = {
    statusCode: 400,
    error: 'Bad Request',
    message: 'Validation failed',
    errors: [{ field: 'to_date', message: 'to_date cannot be before from_date' }],
};
const profileResponse = {
    type: 'object',
    description: 'Same document from GET /users/me, GET /users/me/profile, and GET /users/{id}/profile. Public callers do not receive `private`, `deletion`, grades, or document URLs. Ratings and counts are numbers. Lists are arrays, never null. Dates are YYYY-MM-DD. `joinedAt` is ISO-8601.',
    properties: {
        id: { type: 'number', example: 29 },
        name: { type: 'string' },
        username: { type: 'string', nullable: true },
        shareUrl: {
            type: 'string',
            example: 'https://jobsloot.com/users/29',
        },
        profile_photo: { type: 'string', nullable: true },
        cover_photo: { type: 'string', nullable: true },
        headline: { type: 'string', nullable: true },
        about: { type: 'string', nullable: true },
        open_to_work: { type: 'boolean' },
        skills: { type: 'array', items: { type: 'string' } },
        technical_skills: { type: 'array', items: { type: 'string' } },
        soft_skills: { type: 'array', items: { type: 'string' } },
        experience: {
            type: 'array',
            description: 'Current employment first, then previous employment from newest end date to oldest. Each row has `id`. `experience_certificate` is owner-only.',
            items: { type: 'object' },
        },
        education: {
            type: 'array',
            description: 'Newest graduation year first. Each row has `id`. `gpa_or_grade` and `degree_document` are owner-only.',
            items: { type: 'object' },
        },
        certifications: {
            type: 'array',
            description: 'Newest issue date first. Each row has `id`. `certificate_file` is owner-only. `expiry_date` is nullable.',
            items: { type: 'object' },
        },
        languages: {
            type: 'array',
            description: 'Each row has `id`, `language_name`, and `proficiency`.',
            items: { type: 'object' },
        },
        rating: {
            type: 'object',
            properties: {
                average: { type: 'number', example: 0 },
                count: { type: 'number', example: 0 },
            },
        },
        stats: {
            type: 'object',
            properties: {
                followers: { type: 'number' },
                following: { type: 'number' },
                posts: { type: 'number' },
                reels: { type: 'number' },
            },
        },
        pages: { type: 'array', items: { type: 'object' } },
        joinedAt: { type: 'string', format: 'date-time', nullable: true },
        private: {
            type: 'object',
            nullable: true,
            description: 'Owner only. Contact and date of birth. Never bank details.',
        },
        deletion: {
            type: 'object',
            nullable: true,
            description: 'Owner only. Null unless deletion was confirmed. `recoverableUntil` is 30 days after `requestedAt`.',
        },
    },
};
let ProfileController = class ProfileController {
    constructor(profile) {
        this.profile = profile;
    }
    me(req) {
        return this.profile.getProfile(req.user.id, req.user.id);
    }
    myProfile(req) {
        return this.profile.getProfile(req.user.id, req.user.id);
    }
    updateProfile(data, req) {
        return this.profile.updateProfile(req.user.id, data);
    }
    addExperience(data, req) {
        return this.profile.addExperience(req.user.id, data);
    }
    updateExperience(id, data, req) {
        return this.profile.updateExperience(req.user.id, id, data);
    }
    removeExperience(id, req) {
        return this.profile.removeExperience(req.user.id, id);
    }
    addEducation(data, req) {
        return this.profile.addEducation(req.user.id, data);
    }
    updateEducation(id, data, req) {
        return this.profile.updateEducation(req.user.id, id, data);
    }
    removeEducation(id, req) {
        return this.profile.removeEducation(req.user.id, id);
    }
    addCertification(data, req) {
        return this.profile.addCertification(req.user.id, data);
    }
    updateCertification(id, data, req) {
        return this.profile.updateCertification(req.user.id, id, data);
    }
    removeCertification(id, req) {
        return this.profile.removeCertification(req.user.id, id);
    }
    myLanguages(req) {
        return this.profile.listMyLanguages(req.user.id);
    }
    addLanguage(data, req) {
        return this.profile.addLanguage(req.user.id, data);
    }
    updateLanguage(id, data, req) {
        return this.profile.updateLanguage(req.user.id, id, data);
    }
    removeLanguage(id, req) {
        return this.profile.removeLanguage(req.user.id, id);
    }
    userProfile(userId, req) {
        return this.profile.getProfile(userId, req.user.id);
    }
};
exports.ProfileController = ProfileController;
__decorate([
    (0, common_1.Get)('me'),
    (0, swagger_1.ApiOperation)({
        summary: 'My account profile',
        description: 'Same document as `GET /users/me/profile`. Contact details are inside `private`. Bank details, grades on other people, and uploaded documents of other people are never included.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: profileResponse }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "me", null);
__decorate([
    (0, common_1.Get)('me/profile'),
    (0, swagger_1.ApiOperation)({
        summary: 'My full profile',
        description: 'Same shape as `GET /users/me` and the public profile, plus a `private` block (email, phone, DOB, address), my grades, and my document links. Bank details are not included. Send only changed fields on PATCH; `null` clears an optional field.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: profileResponse }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "myProfile", null);
__decorate([
    (0, common_1.Patch)('me/profile'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit my profile',
        description: 'Updates only the fields you send. `null` clears an optional text, photo, link, or skill list. Experience, education, certifications, and languages have their own endpoints. Email, phone, and username have their own flows. Gender and date of birth are cleared with `null` on `PATCH /users/me`. A bad value returns `errors: [{ field, message }]`.',
    }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: fieldErrorExample } }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                headline: {
                    type: 'string',
                    example: 'Warehouse supervisor | 6 years experience',
                },
                about: { type: 'string', example: 'I manage inbound logistics...' },
                profile_photo: { type: 'string', example: 'https://.../me.jpg' },
                cover_photo: { type: 'string', example: 'https://.../cover.jpg' },
                full_name: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                contact_country: { type: 'string' },
                skills: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['Forklift', 'Inventory'],
                },
                technical_skills: { type: 'array', items: { type: 'string' } },
                soft_skills: { type: 'array', items: { type: 'string' } },
                linkedin_url: { type: 'string' },
                github_url: { type: 'string' },
                portfolio_url: { type: 'string' },
                behance_url: { type: 'string' },
                facebook_url: { type: 'string' },
                instagram_url: { type: 'string' },
                twitter_url: { type: 'string' },
                youtube_url: { type: 'string' },
                open_to_work: { type: 'boolean', example: true },
            },
        },
    }),
    __param(0, body(profileSchema)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "updateProfile", null);
__decorate([
    (0, common_1.Post)('me/experience'),
    (0, swagger_1.ApiOperation)({
        summary: 'Add work experience',
        description: '`designation` and `from_date` required; `company_name` or a JobsLoot `pageId`. `to_date` is required unless `currently_working` is true, and it cannot be before `from_date` (`errors[].field` = `to_date`). `null` clears `to_date` only when `currently_working` is true.',
    }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: fieldErrorExample } }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['designation', 'from_date'],
            properties: {
                company_name: { type: 'string', example: 'Acme Traders' },
                pageId: { type: 'number', nullable: true, example: 3 },
                designation: { type: 'string', example: 'Supervisor' },
                department: { type: 'string' },
                employment_type: { type: 'string', enum: EMPLOYMENT_TYPES },
                location: { type: 'string', example: 'Karachi' },
                from_date: { type: 'string', format: 'date', example: '2020-03-01' },
                to_date: { type: 'string', format: 'date', nullable: true },
                currently_working: { type: 'boolean', example: false },
                key_responsibilities: { type: 'string' },
                experience_certificate: { type: 'string' },
            },
        },
    }),
    __param(0, body(experienceCreate)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "addExperience", null);
__decorate([
    (0, common_1.Patch)('me/experience/:id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit an experience (send only what changes)',
        description: 'Send only the fields that changed. Omitted fields stay as they are. `null` clears `department`, `employment_type`, `location`, `key_responsibilities`, `experience_certificate`, and `pageId`. `to_date` can be `null` only when `currently_working` is true. `designation`, `from_date`, and the company (`company_name` or `pageId`) cannot be cleared. The response is the saved row.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: { type: 'object' } }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: fieldErrorExample } }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                company_name: { type: 'string', example: 'Acme Traders' },
                pageId: { type: 'number', nullable: true, example: 3 },
                designation: { type: 'string', example: 'Supervisor' },
                department: { type: 'string', nullable: true },
                employment_type: {
                    type: 'string',
                    enum: EMPLOYMENT_TYPES,
                    nullable: true,
                },
                location: { type: 'string', nullable: true, example: 'Karachi' },
                from_date: { type: 'string', format: 'date', example: '2020-03-01' },
                to_date: { type: 'string', format: 'date', nullable: true },
                currently_working: { type: 'boolean' },
                key_responsibilities: { type: 'string', nullable: true },
                experience_certificate: { type: 'string', nullable: true },
            },
        },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, body(experienceUpdate)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "updateExperience", null);
__decorate([
    (0, common_1.Delete)('me/experience/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove an experience' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeExperience", null);
__decorate([
    (0, common_1.Post)('me/education'),
    (0, swagger_1.ApiOperation)({
        summary: 'Add education',
        description: '`institution_name` required. `graduation_year` cannot be before `start_year`. `null` clears an optional year, grade, description, or document. The saved row includes every field plus `id`.',
    }),
    (0, swagger_1.ApiResponse)({
        status: 400,
        schema: {
            example: {
                ...fieldErrorExample,
                errors: [
                    {
                        field: 'graduation_year',
                        message: 'graduation_year cannot be before start_year',
                    },
                ],
            },
        },
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['institution_name'],
            properties: {
                institution_name: { type: 'string', example: 'University of Karachi' },
                highest_qualification: { type: 'string', example: 'BBA' },
                field_of_study: { type: 'string', example: 'Supply chain' },
                start_year: { type: 'string', example: '2016' },
                graduation_year: { type: 'string', example: '2020' },
                gpa_or_grade: { type: 'string', example: '3.4' },
                description: { type: 'string' },
                degree_document: { type: 'string' },
            },
        },
    }),
    __param(0, body(educationCreate)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "addEducation", null);
__decorate([
    (0, common_1.Patch)('me/education/:id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit an education entry',
        description: 'Send only the fields that changed. `null` clears `highest_qualification`, `field_of_study`, `start_year`, `graduation_year`, `gpa_or_grade`, `description`, and `degree_document`. `institution_name` cannot be cleared. `graduation_year` cannot be before `start_year`.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: { type: 'object' } }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: fieldErrorExample } }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                institution_name: { type: 'string', example: 'University of Karachi' },
                highest_qualification: { type: 'string', nullable: true },
                field_of_study: { type: 'string', nullable: true },
                start_year: { type: 'string', nullable: true, example: '2016' },
                graduation_year: { type: 'string', nullable: true, example: '2020' },
                gpa_or_grade: { type: 'string', nullable: true },
                description: { type: 'string', nullable: true },
                degree_document: { type: 'string', nullable: true },
            },
        },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, body(educationUpdate)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "updateEducation", null);
__decorate([
    (0, common_1.Delete)('me/education/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove an education entry' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeEducation", null);
__decorate([
    (0, common_1.Post)('me/certifications'),
    (0, swagger_1.ApiOperation)({
        summary: 'Add a certification',
        description: '`certification_name` required. `expiry_date` is nullable and cannot be before `certification_date`. The saved row includes credential id, credential URL, dates, and `id`. `certificate_file` is returned only to the owner.',
    }),
    (0, swagger_1.ApiResponse)({
        status: 400,
        schema: {
            example: {
                ...fieldErrorExample,
                errors: [
                    {
                        field: 'expiry_date',
                        message: 'expiry_date cannot be before certification_date',
                    },
                ],
            },
        },
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['certification_name'],
            properties: {
                certification_name: { type: 'string', example: 'Forklift operator' },
                issuing_institution: { type: 'string' },
                certification_date: { type: 'string', format: 'date' },
                expiry_date: { type: 'string', format: 'date', nullable: true },
                credential_id: { type: 'string' },
                credential_url: { type: 'string' },
                certificate_file: { type: 'string' },
            },
        },
    }),
    __param(0, body(certificationCreate)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "addCertification", null);
__decorate([
    (0, common_1.Patch)('me/certifications/:id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit a certification',
        description: 'Send only the fields that changed. `null` clears `issuing_institution`, `certification_date`, `expiry_date`, `credential_id`, `credential_url`, and `certificate_file`. `certification_name` cannot be cleared. `expiry_date` cannot be before `certification_date`.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: { type: 'object' } }),
    (0, swagger_1.ApiResponse)({ status: 400, schema: { example: fieldErrorExample } }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                certification_name: { type: 'string', example: 'Forklift operator' },
                issuing_institution: { type: 'string', nullable: true },
                certification_date: { type: 'string', format: 'date', nullable: true },
                expiry_date: { type: 'string', format: 'date', nullable: true },
                credential_id: { type: 'string', nullable: true },
                credential_url: { type: 'string', nullable: true },
                certificate_file: { type: 'string', nullable: true },
            },
        },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, body(certificationUpdate)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "updateCertification", null);
__decorate([
    (0, common_1.Delete)('me/certifications/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a certification' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeCertification", null);
__decorate([
    (0, common_1.Get)('me/languages'),
    (0, swagger_1.ApiOperation)({
        summary: 'My languages',
        description: 'Same list as `languages` on the profile: best spoken first. Levels: `basic`, `conversational`, `fluent`, `native`.',
    }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "myLanguages", null);
__decorate([
    (0, common_1.Post)('me/languages'),
    (0, swagger_1.ApiOperation)({
        summary: 'Add a language',
        description: 'Both fields required. `language_name` is free text (trimmed, first letter capital); adding the same language twice is 409 (any letter case). Up to 20 languages. This is the profile list, not the app language.',
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            required: ['language_name', 'proficiency'],
            properties: {
                language_name: { type: 'string', example: 'Urdu' },
                proficiency: {
                    type: 'string',
                    enum: [...user_language_entity_1.LANGUAGE_LEVELS],
                    example: 'native',
                },
            },
        },
    }),
    __param(0, body(languageCreate)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "addLanguage", null);
__decorate([
    (0, common_1.Patch)('me/languages/:id'),
    (0, swagger_1.ApiOperation)({
        summary: 'Edit a language (name and / or level)',
        description: 'Send `language_name`, `proficiency`, or both. Neither field can be cleared: omit a field to leave it unchanged. Levels: `basic`, `conversational`, `fluent`, `native`. A duplicate name is 409.',
    }),
    (0, swagger_1.ApiOkResponse)({
        schema: {
            type: 'object',
            properties: {
                id: { type: 'number' },
                language_name: { type: 'string' },
                proficiency: { type: 'string' },
            },
        },
    }),
    (0, swagger_1.ApiBody)({
        schema: {
            type: 'object',
            properties: {
                language_name: { type: 'string', example: 'Urdu' },
                proficiency: {
                    type: 'string',
                    enum: [...user_language_entity_1.LANGUAGE_LEVELS],
                    example: 'fluent',
                },
            },
        },
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, body(languageUpdate)),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "updateLanguage", null);
__decorate([
    (0, common_1.Delete)('me/languages/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a language' }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeLanguage", null);
__decorate([
    (0, common_1.Get)(':userId/profile'),
    (0, swagger_1.ApiOperation)({
        summary: 'Public profile of a user',
        description: 'Same document as `GET /users/me`, without `private`, `deletion`, grades, bank details, contact details, or uploaded documents. `shareUrl` is the permanent `https://jobsloot.com/users/{id}` link. A profile scheduled for deletion returns 404.',
    }),
    (0, swagger_1.ApiOkResponse)({ schema: profileResponse }),
    __param(0, (0, common_1.Param)('userId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "userProfile", null);
exports.ProfileController = ProfileController = __decorate([
    (0, swagger_1.ApiTags)('Profile'),
    (0, swagger_1.ApiBearerAuth)('JWT'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttler_1.Throttle)({ default: { limit: 300, ttl: 60000 } }),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [profile_service_1.ProfileService])
], ProfileController);
//# sourceMappingURL=profile.controller.js.map