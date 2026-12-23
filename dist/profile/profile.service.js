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
exports.ProfileService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("../users/entities/user.entity");
const work_experience_entity_1 = require("../users/entities/work-experience.entity");
const education_entity_1 = require("../users/entities/education.entity");
const certification_entity_1 = require("../users/entities/certification.entity");
const user_language_entity_1 = require("../users/entities/user-language.entity");
const page_entity_1 = require("../pages/entities/page.entity");
const page_member_entity_1 = require("../pages/entities/page-member.entity");
const follow_service_1 = require("../follow/follow.service");
const post_entity_1 = require("../posts/entities/post.entity");
const field_error_1 = require("../common/field-error");
const share_url_1 = require("../common/share-url");
const PROFILE_FIELDS = [
    'headline',
    'profile_photo',
    'cover_photo',
    'full_name',
    'city',
    'state',
    'contact_country',
    'skills',
    'technical_skills',
    'soft_skills',
    'linkedin_url',
    'github_url',
    'portfolio_url',
    'behance_url',
    'facebook_url',
    'instagram_url',
    'twitter_url',
    'youtube_url',
    'open_to_work',
];
const EXPERIENCE_FIELDS = [
    'company_name',
    'pageId',
    'designation',
    'department',
    'employment_type',
    'location',
    'from_date',
    'to_date',
    'currently_working',
    'key_responsibilities',
    'experience_certificate',
];
const EDUCATION_FIELDS = [
    'institution_name',
    'highest_qualification',
    'field_of_study',
    'start_year',
    'graduation_year',
    'gpa_or_grade',
    'description',
    'degree_document',
];
const CERTIFICATION_FIELDS = [
    'certification_name',
    'issuing_institution',
    'certification_date',
    'expiry_date',
    'credential_id',
    'credential_url',
    'certificate_file',
];
const MAX_LANGUAGES = 20;
const pick = (data, fields) => {
    const out = {};
    for (const f of fields)
        if (data[f] !== undefined)
            out[f] = data[f];
    return out;
};
const cleanList = (list) => {
    if (list == null)
        return [];
    return [...new Set(list.map((s) => String(s).trim()).filter(Boolean))].slice(0, 50);
};
const num = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
};
const dateOnly = (value) => {
    if (value == null || value === '')
        return null;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return value.slice(0, 10);
    }
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime()))
        return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};
const iso = (value) => {
    if (!value)
        return null;
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const yearNum = (value) => {
    const n = Number(String(value ?? '').slice(0, 4));
    return Number.isFinite(n) && n > 0 ? n : 0;
};
const timeOf = (value) => {
    if (!value)
        return 0;
    const t = new Date(value).getTime();
    return Number.isNaN(t) ? 0 : t;
};
let ProfileService = class ProfileService {
    constructor(userRepo, expRepo, eduRepo, certRepo, langRepo, pageRepo, memberRepo, postRepo, followService) {
        this.userRepo = userRepo;
        this.expRepo = expRepo;
        this.eduRepo = eduRepo;
        this.certRepo = certRepo;
        this.langRepo = langRepo;
        this.pageRepo = pageRepo;
        this.memberRepo = memberRepo;
        this.postRepo = postRepo;
        this.followService = followService;
    }
    async getProfile(targetId, viewerId) {
        const user = await this.userRepo.findOne({ where: { id: targetId } });
        if (!user || user.isBanned)
            throw new common_1.NotFoundException('User not found');
        const isMe = targetId === viewerId;
        if (user.deletionRequestedAt) {
            const purgeAt = new Date(new Date(user.deletionRequestedAt).getTime() + share_url_1.ACCOUNT_RECOVERY_MS);
            if (purgeAt.getTime() <= Date.now()) {
                await this.anonymizeDeletedAccount(user.id);
                throw new common_1.NotFoundException('User not found');
            }
            if (!isMe)
                throw new common_1.NotFoundException('User not found');
        }
        const experiences = [...(user.work_experience || [])].sort((a, b) => Number(b.currently_working) - Number(a.currently_working) ||
            timeOf(b.to_date || b.from_date) - timeOf(a.to_date || a.from_date) ||
            b.id - a.id);
        const expPages = await this.pageCards(experiences.map((e) => e.pageId).filter(Boolean));
        const educations = [...(user.education || [])].sort((a, b) => yearNum(b.graduation_year) - yearNum(a.graduation_year) ||
            yearNum(b.start_year) - yearNum(a.start_year) ||
            b.id - a.id);
        const certifications = [...(user.certifications || [])].sort((a, b) => timeOf(b.certification_date) - timeOf(a.certification_date) ||
            b.id - a.id);
        const view = {
            id: user.id,
            name: (0, follow_service_1.fullName)(user),
            firstName: user.firstName,
            lastName: user.lastName,
            username: user.username,
            shareUrl: (0, share_url_1.userShareUrl)(user.id),
            profile_photo: user.profile_photo ?? null,
            cover_photo: user.cover_photo ?? null,
            headline: user.headline ?? null,
            about: user.professional_summary ?? null,
            open_to_work: !!user.open_to_work,
            location: {
                city: user.cityEntity?.name ?? user.city ?? null,
                state: user.state ?? null,
                country: user.country?.name ?? user.contact_country ?? null,
            },
            links: {
                linkedin: user.linkedin_url ?? null,
                github: user.github_url ?? null,
                portfolio: user.portfolio_url ?? null,
                behance: user.behance_url ?? null,
                facebook: user.facebook_url ?? null,
                instagram: user.instagram_url ?? null,
                twitter: user.twitter_url ?? null,
                youtube: user.youtube_url ?? null,
            },
            skills: user.skills ?? [],
            technical_skills: user.technical_skills ?? [],
            soft_skills: user.soft_skills ?? [],
            experience: experiences.map((e) => this.experienceView(e, expPages, isMe)),
            education: educations.map((e) => this.educationView(e, isMe)),
            certifications: certifications.map((c) => this.certificationView(c, isMe)),
            languages: await this.languageViews(user.id),
            rating: {
                average: num(user.ratingAverage),
                count: num(user.ratingCount),
            },
            stats: {
                followers: num(user.followersCount),
                following: num(user.followingCount),
                ...(await (0, post_entity_1.countContent)(this.postRepo, { userId: user.id }, isMe)),
            },
            pages: await this.managedPages(user.id),
            viewer: {
                isMe,
                isFollowing: isMe
                    ? false
                    : await this.followService.isFollowing(viewerId, 'user', user.id),
            },
            joinedAt: iso(user.createdAt),
        };
        if (isMe) {
            const requestedAt = iso(user.deletionRequestedAt);
            view.private = {
                email: user.email ?? null,
                phone: user.phone ?? null,
                alternate_phone: user.alternate_phone ?? null,
                gender: user.gender ?? null,
                date_of_birth: dateOnly(user.date_of_birth),
                nationality: user.nationality ?? null,
                address_line1: user.address_line1 ?? null,
                address_line2: user.address_line2 ?? null,
                postal_code: user.postal_code ?? null,
            };
            view.deletion = requestedAt
                ? {
                    requestedAt,
                    recoverableUntil: iso(new Date(new Date(user.deletionRequestedAt).getTime() +
                        share_url_1.ACCOUNT_RECOVERY_MS)),
                    recoveryDays: 30,
                }
                : null;
        }
        return view;
    }
    experienceView(e, pages, isMe) {
        const pageId = e.pageId;
        return {
            id: e.id,
            company_name: e.company_name,
            designation: e.designation,
            department: e.department,
            employment_type: e.employment_type,
            location: e.location ?? null,
            from_date: dateOnly(e.from_date),
            to_date: dateOnly(e.to_date),
            currently_working: e.currently_working,
            key_responsibilities: e.key_responsibilities,
            page: pageId ? (pages.get(pageId) ?? null) : null,
            ...(isMe ? { experience_certificate: e.experience_certificate } : {}),
        };
    }
    educationView(e, isMe) {
        return {
            id: e.id,
            institution_name: e.institution_name,
            highest_qualification: e.highest_qualification,
            field_of_study: e.field_of_study,
            start_year: e.start_year ?? null,
            graduation_year: e.graduation_year ?? null,
            description: e.description ?? null,
            ...(isMe
                ? {
                    gpa_or_grade: e.gpa_or_grade ?? null,
                    degree_document: e.degree_document ?? null,
                }
                : {}),
        };
    }
    certificationView(c, isMe) {
        return {
            id: c.id,
            certification_name: c.certification_name,
            issuing_institution: c.issuing_institution,
            certification_date: dateOnly(c.certification_date),
            expiry_date: dateOnly(c.expiry_date),
            credential_id: c.credential_id,
            credential_url: c.credential_url,
            ...(isMe ? { certificate_file: c.certificate_file } : {}),
        };
    }
    languageView(l) {
        return {
            id: l.id,
            language_name: l.language_name,
            proficiency: l.proficiency,
        };
    }
    async languageViews(userId) {
        const rows = await this.langRepo.find({ where: { userId } });
        const rank = (l) => user_language_entity_1.LANGUAGE_LEVELS.indexOf(l.proficiency);
        return rows
            .sort((a, b) => rank(b) - rank(a) || a.language_name.localeCompare(b.language_name))
            .map((l) => this.languageView(l));
    }
    async pageCards(ids) {
        const unique = [...new Set(ids)];
        const pages = unique.length
            ? await this.pageRepo.find({
                where: { id: (0, typeorm_2.In)(unique) },
                select: ['id', 'page_name', 'username', 'page_logo', 'is_verified'],
            })
            : [];
        return new Map(pages.map((p) => [
            p.id,
            {
                id: p.id,
                page_name: p.page_name,
                username: p.username,
                page_logo: p.page_logo,
                is_verified: !!p.is_verified,
                shareUrl: (0, share_url_1.pageShareUrl)(p.id),
            },
        ]));
    }
    async managedPages(userId) {
        const members = await this.memberRepo.find({ where: { userId } });
        const pages = await this.pageCards(members.map((m) => m.pageId));
        return members
            .map((m) => {
            const card = pages.get(m.pageId);
            return card ? { ...card, role: m.role } : null;
        })
            .filter((p) => !!p);
    }
    async updateProfile(userId, data) {
        const patch = pick(data, PROFILE_FIELDS);
        if (data.about !== undefined)
            patch.professional_summary = data.about;
        for (const k of ['skills', 'technical_skills', 'soft_skills']) {
            if (patch[k] !== undefined)
                patch[k] = cleanList(patch[k]);
        }
        if (!Object.keys(patch).length) {
            throw new common_1.BadRequestException('Nothing to update');
        }
        await this.userRepo.update(userId, patch);
        return this.getProfile(userId, userId);
    }
    async addExperience(userId, data) {
        const values = await this.normalizeExperience(data);
        const saved = await this.expRepo.save(this.expRepo.create({ ...values, user: { id: userId } }));
        return this.oneExperience(saved.id, userId);
    }
    async updateExperience(userId, id, data) {
        const existing = await this.ownExperience(id, userId);
        const values = await this.normalizeExperience(data, existing);
        await this.expRepo.update(id, values);
        return this.oneExperience(id, userId);
    }
    async removeExperience(userId, id) {
        await this.ownExperience(id, userId);
        await this.expRepo.delete(id);
        return { message: 'Experience removed' };
    }
    async ownExperience(id, userId) {
        const row = await this.expRepo.findOne({
            where: { id, user: { id: userId } },
        });
        if (!row)
            throw new common_1.NotFoundException('Experience not found');
        return row;
    }
    async oneExperience(id, userId) {
        const row = await this.ownExperience(id, userId);
        const pages = await this.pageCards([row.pageId].filter(Boolean));
        return this.experienceView(row, pages, true);
    }
    async normalizeExperience(data, existing) {
        const v = {
            ...(existing ? pick(existing, EXPERIENCE_FIELDS) : {}),
            ...pick(data, EXPERIENCE_FIELDS),
        };
        if (v.pageId) {
            const page = await this.pageRepo.findOne({
                where: { id: v.pageId },
                select: ['id', 'page_name'],
            });
            if (!page)
                throw new common_1.BadRequestException('Page not found');
            if (data.company_name === undefined &&
                (!existing || data.pageId !== undefined)) {
                v.company_name = page.page_name;
            }
        }
        else {
            v.pageId = null;
        }
        if (!v.company_name) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'company_name',
                    message: 'company_name (or a pageId) is required',
                },
            ]);
        }
        if (!v.designation) {
            (0, field_error_1.validationFailed)([
                { field: 'designation', message: 'designation is required' },
            ]);
        }
        if (!v.from_date) {
            (0, field_error_1.validationFailed)([{ field: 'from_date', message: 'from_date is required' }]);
        }
        if (v.currently_working) {
            v.to_date = null;
        }
        else if (!v.to_date) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'to_date',
                    message: 'to_date is required unless you currently work here',
                },
            ]);
        }
        else if (new Date(v.to_date) < new Date(v.from_date)) {
            (0, field_error_1.validationFailed)([
                { field: 'to_date', message: 'to_date cannot be before from_date' },
            ]);
        }
        v.currently_working = !!v.currently_working;
        for (const field of [
            'department',
            'employment_type',
            'location',
            'key_responsibilities',
            'experience_certificate',
        ]) {
            if (v[field] === '')
                v[field] = null;
        }
        return v;
    }
    async addEducation(userId, data) {
        const values = this.normalizeEducation(data);
        const saved = await this.eduRepo.save(this.eduRepo.create({ ...values, user: { id: userId } }));
        return this.educationView(saved, true);
    }
    async updateEducation(userId, id, data) {
        const existing = await this.ownEducation(id, userId);
        await this.eduRepo.update(id, this.normalizeEducation(data, existing));
        return this.educationView(await this.ownEducation(id, userId), true);
    }
    async removeEducation(userId, id) {
        await this.ownEducation(id, userId);
        await this.eduRepo.delete(id);
        return { message: 'Education removed' };
    }
    async ownEducation(id, userId) {
        const row = await this.eduRepo.findOne({
            where: { id, user: { id: userId } },
        });
        if (!row)
            throw new common_1.NotFoundException('Education not found');
        return row;
    }
    normalizeEducation(data, existing) {
        const v = {
            ...(existing ? pick(existing, EDUCATION_FIELDS) : {}),
            ...pick(data, EDUCATION_FIELDS),
        };
        if (!v.institution_name) {
            (0, field_error_1.validationFailed)([
                { field: 'institution_name', message: 'institution_name is required' },
            ]);
        }
        const start = yearNum(v.start_year);
        const graduated = yearNum(v.graduation_year);
        if (start && graduated && graduated < start) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'graduation_year',
                    message: 'graduation_year cannot be before start_year',
                },
            ]);
        }
        for (const field of [
            'highest_qualification',
            'field_of_study',
            'start_year',
            'graduation_year',
            'gpa_or_grade',
            'description',
            'degree_document',
        ]) {
            if (v[field] === '')
                v[field] = null;
        }
        return v;
    }
    async addCertification(userId, data) {
        const values = this.normalizeCertification(data);
        const saved = await this.certRepo.save(this.certRepo.create({ ...values, user: { id: userId } }));
        return this.certificationView(saved, true);
    }
    async updateCertification(userId, id, data) {
        const existing = await this.ownCertification(id, userId);
        await this.certRepo.update(id, this.normalizeCertification(data, existing));
        return this.certificationView(await this.ownCertification(id, userId), true);
    }
    async removeCertification(userId, id) {
        await this.ownCertification(id, userId);
        await this.certRepo.delete(id);
        return { message: 'Certification removed' };
    }
    async ownCertification(id, userId) {
        const row = await this.certRepo.findOne({
            where: { id, user: { id: userId } },
        });
        if (!row)
            throw new common_1.NotFoundException('Certification not found');
        return row;
    }
    normalizeCertification(data, existing) {
        const v = {
            ...(existing ? pick(existing, CERTIFICATION_FIELDS) : {}),
            ...pick(data, CERTIFICATION_FIELDS),
        };
        if (!v.certification_name) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'certification_name',
                    message: 'certification_name is required',
                },
            ]);
        }
        if (v.certification_date &&
            v.expiry_date &&
            new Date(v.expiry_date) < new Date(v.certification_date)) {
            (0, field_error_1.validationFailed)([
                {
                    field: 'expiry_date',
                    message: 'expiry_date cannot be before certification_date',
                },
            ]);
        }
        for (const field of [
            'issuing_institution',
            'certification_date',
            'expiry_date',
            'credential_id',
            'credential_url',
            'certificate_file',
        ]) {
            if (v[field] === '')
                v[field] = null;
        }
        return v;
    }
    async addLanguage(userId, data) {
        const name = this.cleanLanguageName(data.language_name);
        const key = name.toLowerCase();
        if ((await this.langRepo.count({ where: { userId } })) >= MAX_LANGUAGES) {
            throw new common_1.BadRequestException(`You can list at most ${MAX_LANGUAGES} languages`);
        }
        if (await this.langRepo.exist({ where: { userId, languageKey: key } })) {
            throw new common_1.ConflictException('You already added this language');
        }
        const saved = await this.langRepo.save(this.langRepo.create({
            userId,
            language_name: name,
            languageKey: key,
            proficiency: data.proficiency,
        }));
        return this.languageView(saved);
    }
    async updateLanguage(userId, id, data) {
        const row = await this.ownLanguage(id, userId);
        const patch = {};
        if (data.language_name !== undefined) {
            const name = this.cleanLanguageName(data.language_name);
            const key = name.toLowerCase();
            if (key !== row.languageKey) {
                if (await this.langRepo.exist({ where: { userId, languageKey: key } })) {
                    throw new common_1.ConflictException('You already added this language');
                }
            }
            patch.language_name = name;
            patch.languageKey = key;
        }
        if (data.proficiency !== undefined)
            patch.proficiency = data.proficiency;
        await this.langRepo.update(id, patch);
        return this.languageView(await this.ownLanguage(id, userId));
    }
    async removeLanguage(userId, id) {
        await this.ownLanguage(id, userId);
        await this.langRepo.delete(id);
        return { message: 'Language removed' };
    }
    listMyLanguages(userId) {
        return this.languageViews(userId);
    }
    async ownLanguage(id, userId) {
        const row = await this.langRepo.findOne({ where: { id, userId } });
        if (!row)
            throw new common_1.NotFoundException('Language not found');
        return row;
    }
    cleanLanguageName(raw) {
        const name = String(raw ?? '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!name)
            throw new common_1.BadRequestException('language_name is required');
        return name.charAt(0).toUpperCase() + name.slice(1);
    }
    async anonymizeDeletedAccount(userId) {
        await this.userRepo.update(userId, {
            isBanned: true,
            email: null,
            phone: null,
            firstName: 'Deleted',
            lastName: 'User',
            full_name: 'Deleted user',
            username: `deleted_${userId}`,
            profile_photo: null,
            cover_photo: null,
            headline: null,
            professional_summary: null,
            alternate_phone: null,
            address_line1: null,
            address_line2: null,
            bank_name: null,
            account_number: null,
            iban: null,
            branch_name: null,
            swift_code: null,
        });
    }
};
exports.ProfileService = ProfileService;
exports.ProfileService = ProfileService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(work_experience_entity_1.WorkExperience)),
    __param(2, (0, typeorm_1.InjectRepository)(education_entity_1.Education)),
    __param(3, (0, typeorm_1.InjectRepository)(certification_entity_1.Certification)),
    __param(4, (0, typeorm_1.InjectRepository)(user_language_entity_1.UserLanguage)),
    __param(5, (0, typeorm_1.InjectRepository)(page_entity_1.Page)),
    __param(6, (0, typeorm_1.InjectRepository)(page_member_entity_1.PageMember)),
    __param(7, (0, typeorm_1.InjectRepository)(post_entity_1.Post)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        follow_service_1.FollowService])
], ProfileService);
//# sourceMappingURL=profile.service.js.map