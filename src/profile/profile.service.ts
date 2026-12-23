import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { WorkExperience } from 'src/users/entities/work-experience.entity';
import { Education } from 'src/users/entities/education.entity';
import { Certification } from 'src/users/entities/certification.entity';
import {
  LANGUAGE_LEVELS,
  UserLanguage,
} from 'src/users/entities/user-language.entity';
import { Page } from 'src/pages/entities/page.entity';
import { PageMember } from 'src/pages/entities/page-member.entity';
import { FollowService, fullName } from 'src/follow/follow.service';
import { Post, countContent } from 'src/posts/entities/post.entity';
import { validationFailed } from 'src/common/field-error';
import {
  ACCOUNT_RECOVERY_MS,
  pageShareUrl,
  userShareUrl,
} from 'src/common/share-url';

/** Fields a user may set through PATCH /users/me/profile */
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
] as const;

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
] as const;

const EDUCATION_FIELDS = [
  'institution_name',
  'highest_qualification',
  'field_of_study',
  'start_year',
  'graduation_year',
  'gpa_or_grade',
  'description',
  'degree_document',
] as const;

const CERTIFICATION_FIELDS = [
  'certification_name',
  'issuing_institution',
  'certification_date',
  'expiry_date',
  'credential_id',
  'credential_url',
  'certificate_file',
] as const;

/** a person can list this many languages */
const MAX_LANGUAGES = 20;

const pick = (data: any, fields: readonly string[]) => {
  const out: Record<string, any> = {};
  for (const f of fields) if (data[f] !== undefined) out[f] = data[f];
  return out;
};

const cleanList = (list?: string[] | null) => {
  if (list == null) return [];
  return [...new Set(list.map((s) => String(s).trim()).filter(Boolean))].slice(
    0,
    50,
  );
};

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** Calendar date, never a timezone-shifted datetime. */
const dateOnly = (value: Date | string | null | undefined): string | null => {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const iso = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const yearNum = (value?: string | null) => {
  const n = Number(String(value ?? '').slice(0, 4));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const timeOf = (value?: Date | string | null) => {
  if (!value) return 0;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
};

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(WorkExperience)
    private readonly expRepo: Repository<WorkExperience>,
    @InjectRepository(Education)
    private readonly eduRepo: Repository<Education>,
    @InjectRepository(Certification)
    private readonly certRepo: Repository<Certification>,
    @InjectRepository(UserLanguage)
    private readonly langRepo: Repository<UserLanguage>,
    @InjectRepository(Page) private readonly pageRepo: Repository<Page>,
    @InjectRepository(PageMember)
    private readonly memberRepo: Repository<PageMember>,
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    private readonly followService: FollowService,
  ) {}

  // ────────────────────────────────────────────────
  // VIEW (public profile + my own profile)
  // ────────────────────────────────────────────────

  /**
   * LinkedIn-style profile. Everybody sees the public part; the owner also
   * gets a `private` block (contact + documents). Bank details, KYC, password
   * and tokens are never part of any profile view.
   */
  async getProfile(targetId: number, viewerId: number) {
    const user = await this.userRepo.findOne({ where: { id: targetId } });
    if (!user || user.isBanned) throw new NotFoundException('User not found');

    const isMe = targetId === viewerId;
    if (user.deletionRequestedAt) {
      const purgeAt = new Date(
        new Date(user.deletionRequestedAt).getTime() + ACCOUNT_RECOVERY_MS,
      );
      if (purgeAt.getTime() <= Date.now()) {
        await this.anonymizeDeletedAccount(user.id);
        throw new NotFoundException('User not found');
      }
      if (!isMe) throw new NotFoundException('User not found');
    }

    const experiences = [...(user.work_experience || [])].sort(
      (a, b) =>
        Number(b.currently_working) - Number(a.currently_working) ||
        timeOf(b.to_date || b.from_date) - timeOf(a.to_date || a.from_date) ||
        b.id - a.id,
    );
    const expPages = await this.pageCards(
      experiences.map((e) => (e as any).pageId).filter(Boolean),
    );
    const educations = [...(user.education || [])].sort(
      (a, b) =>
        yearNum(b.graduation_year) - yearNum(a.graduation_year) ||
        yearNum(b.start_year) - yearNum(a.start_year) ||
        b.id - a.id,
    );
    const certifications = [...(user.certifications || [])].sort(
      (a, b) =>
        timeOf(b.certification_date) - timeOf(a.certification_date) ||
        b.id - a.id,
    );

    const view: Record<string, any> = {
      id: user.id,
      name: fullName(user),
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      shareUrl: userShareUrl(user.id),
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
      experience: experiences.map((e) =>
        this.experienceView(e, expPages, isMe),
      ),
      education: educations.map((e) => this.educationView(e, isMe)),
      certifications: certifications.map((c) =>
        this.certificationView(c, isMe),
      ),
      languages: await this.languageViews(user.id),
      rating: {
        average: num(user.ratingAverage),
        count: num(user.ratingCount),
      },
      stats: {
        followers: num(user.followersCount),
        following: num(user.followingCount),
        ...(await countContent(this.postRepo, { userId: user.id }, isMe)),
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
            recoverableUntil: iso(
              new Date(
                new Date(user.deletionRequestedAt as Date).getTime() +
                  ACCOUNT_RECOVERY_MS,
              ),
            ),
            recoveryDays: 30,
          }
        : null;
    }
    return view;
  }

  private experienceView(
    e: WorkExperience,
    pages: Map<number, any>,
    isMe: boolean,
  ) {
    const pageId = (e as any).pageId as number | null;
    return {
      id: e.id,
      company_name: e.company_name,
      designation: e.designation,
      department: e.department,
      employment_type: e.employment_type,
      location: (e as any).location ?? null,
      from_date: dateOnly(e.from_date),
      to_date: dateOnly(e.to_date),
      currently_working: e.currently_working,
      key_responsibilities: e.key_responsibilities,
      page: pageId ? (pages.get(pageId) ?? null) : null,
      ...(isMe ? { experience_certificate: e.experience_certificate } : {}),
    };
  }

  private educationView(e: Education, isMe: boolean) {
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

  private certificationView(c: Certification, isMe: boolean) {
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

  private languageView(l: UserLanguage) {
    return {
      id: l.id,
      language_name: l.language_name,
      proficiency: l.proficiency,
    };
  }

  /** best spoken first (native, fluent...), then A-Z */
  private async languageViews(userId: number) {
    const rows = await this.langRepo.find({ where: { userId } });
    const rank = (l: UserLanguage) => LANGUAGE_LEVELS.indexOf(l.proficiency);
    return rows
      .sort(
        (a, b) =>
          rank(b) - rank(a) || a.language_name.localeCompare(b.language_name),
      )
      .map((l) => this.languageView(l));
  }

  private async pageCards(ids: number[]) {
    const unique = [...new Set(ids)];
    const pages = unique.length
      ? await this.pageRepo.find({
          where: { id: In(unique) },
          select: ['id', 'page_name', 'username', 'page_logo', 'is_verified'],
        })
      : [];
    return new Map(
      pages.map((p) => [
        p.id,
        {
          id: p.id,
          page_name: p.page_name,
          username: p.username,
          page_logo: p.page_logo,
          is_verified: !!p.is_verified,
          shareUrl: pageShareUrl(p.id),
        },
      ]),
    );
  }

  /** Pages the user owns / belongs to (public pages, so safe to show) */
  private async managedPages(userId: number) {
    const members = await this.memberRepo.find({ where: { userId } });
    const pages = await this.pageCards(members.map((m) => m.pageId));
    return members
      .map((m) => {
        const card = pages.get(m.pageId);
        return card ? { ...card, role: m.role } : null;
      })
      .filter((p): p is NonNullable<typeof p> => !!p);
  }

  // ────────────────────────────────────────────────
  // EDIT PROFILE
  // ────────────────────────────────────────────────

  async updateProfile(userId: number, data: any) {
    const patch: Record<string, any> = pick(data, PROFILE_FIELDS);
    if (data.about !== undefined) patch.professional_summary = data.about;
    for (const k of ['skills', 'technical_skills', 'soft_skills']) {
      if (patch[k] !== undefined) patch[k] = cleanList(patch[k]);
    }
    if (!Object.keys(patch).length) {
      throw new BadRequestException('Nothing to update');
    }

    await this.userRepo.update(userId, patch);
    return this.getProfile(userId, userId);
  }

  // ────────────────────────────────────────────────
  // EXPERIENCE
  // ────────────────────────────────────────────────

  async addExperience(userId: number, data: any) {
    const values = await this.normalizeExperience(data);
    const saved = await this.expRepo.save(
      this.expRepo.create({ ...values, user: { id: userId } as User }),
    );
    return this.oneExperience(saved.id, userId);
  }

  async updateExperience(userId: number, id: number, data: any) {
    const existing = await this.ownExperience(id, userId);
    const values = await this.normalizeExperience(data, existing);
    await this.expRepo.update(id, values);
    return this.oneExperience(id, userId);
  }

  async removeExperience(userId: number, id: number) {
    await this.ownExperience(id, userId);
    await this.expRepo.delete(id);
    return { message: 'Experience removed' };
  }

  private async ownExperience(id: number, userId: number) {
    const row = await this.expRepo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!row) throw new NotFoundException('Experience not found');
    return row;
  }

  private async oneExperience(id: number, userId: number) {
    const row = await this.ownExperience(id, userId);
    const pages = await this.pageCards([(row as any).pageId].filter(Boolean));
    return this.experienceView(row, pages, true);
  }

  /** Merge with the existing row (PATCH) and enforce the cross-field rules */
  private async normalizeExperience(data: any, existing?: WorkExperience) {
    const v: Record<string, any> = {
      ...(existing ? pick(existing, EXPERIENCE_FIELDS) : {}),
      ...pick(data, EXPERIENCE_FIELDS),
    };

    if (v.pageId) {
      const page = await this.pageRepo.findOne({
        where: { id: v.pageId },
        select: ['id', 'page_name'],
      });
      if (!page) throw new BadRequestException('Page not found');
      // linking a page fills the company name unless the user wrote one
      if (
        data.company_name === undefined &&
        (!existing || data.pageId !== undefined)
      ) {
        v.company_name = page.page_name;
      }
    } else {
      v.pageId = null;
    }

    if (!v.company_name) {
      validationFailed([
        {
          field: 'company_name',
          message: 'company_name (or a pageId) is required',
        },
      ]);
    }
    if (!v.designation) {
      validationFailed([
        { field: 'designation', message: 'designation is required' },
      ]);
    }
    if (!v.from_date) {
      validationFailed([{ field: 'from_date', message: 'from_date is required' }]);
    }

    if (v.currently_working) {
      v.to_date = null;
    } else if (!v.to_date) {
      validationFailed([
        {
          field: 'to_date',
          message: 'to_date is required unless you currently work here',
        },
      ]);
    } else if (new Date(v.to_date) < new Date(v.from_date)) {
      validationFailed([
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
      if (v[field] === '') v[field] = null;
    }
    return v;
  }

  // ────────────────────────────────────────────────
  // EDUCATION
  // ────────────────────────────────────────────────

  async addEducation(userId: number, data: any) {
    const values = this.normalizeEducation(data);
    const saved = await this.eduRepo.save(
      this.eduRepo.create({ ...values, user: { id: userId } as User }),
    );
    return this.educationView(saved, true);
  }

  async updateEducation(userId: number, id: number, data: any) {
    const existing = await this.ownEducation(id, userId);
    await this.eduRepo.update(id, this.normalizeEducation(data, existing));
    return this.educationView(await this.ownEducation(id, userId), true);
  }

  async removeEducation(userId: number, id: number) {
    await this.ownEducation(id, userId);
    await this.eduRepo.delete(id);
    return { message: 'Education removed' };
  }

  private async ownEducation(id: number, userId: number) {
    const row = await this.eduRepo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!row) throw new NotFoundException('Education not found');
    return row;
  }

  private normalizeEducation(data: any, existing?: Education) {
    const v: Record<string, any> = {
      ...(existing ? pick(existing, EDUCATION_FIELDS) : {}),
      ...pick(data, EDUCATION_FIELDS),
    };
    if (!v.institution_name) {
      validationFailed([
        { field: 'institution_name', message: 'institution_name is required' },
      ]);
    }
    const start = yearNum(v.start_year);
    const graduated = yearNum(v.graduation_year);
    if (start && graduated && graduated < start) {
      validationFailed([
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
      if (v[field] === '') v[field] = null;
    }
    return v;
  }

  // ────────────────────────────────────────────────
  // CERTIFICATIONS
  // ────────────────────────────────────────────────

  async addCertification(userId: number, data: any) {
    const values = this.normalizeCertification(data);
    const saved = await this.certRepo.save(
      this.certRepo.create({ ...values, user: { id: userId } as User }),
    );
    return this.certificationView(saved, true);
  }

  async updateCertification(userId: number, id: number, data: any) {
    const existing = await this.ownCertification(id, userId);
    await this.certRepo.update(id, this.normalizeCertification(data, existing));
    return this.certificationView(
      await this.ownCertification(id, userId),
      true,
    );
  }

  async removeCertification(userId: number, id: number) {
    await this.ownCertification(id, userId);
    await this.certRepo.delete(id);
    return { message: 'Certification removed' };
  }

  private async ownCertification(id: number, userId: number) {
    const row = await this.certRepo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!row) throw new NotFoundException('Certification not found');
    return row;
  }

  private normalizeCertification(data: any, existing?: Certification) {
    const v: Record<string, any> = {
      ...(existing ? pick(existing, CERTIFICATION_FIELDS) : {}),
      ...pick(data, CERTIFICATION_FIELDS),
    };
    if (!v.certification_name) {
      validationFailed([
        {
          field: 'certification_name',
          message: 'certification_name is required',
        },
      ]);
    }
    if (
      v.certification_date &&
      v.expiry_date &&
      new Date(v.expiry_date) < new Date(v.certification_date)
    ) {
      validationFailed([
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
      if (v[field] === '') v[field] = null;
    }
    return v;
  }

  // ────────────────────────────────────────────────
  // LANGUAGES
  // ────────────────────────────────────────────────

  async addLanguage(userId: number, data: any) {
    const name = this.cleanLanguageName(data.language_name);
    const key = name.toLowerCase();

    if ((await this.langRepo.count({ where: { userId } })) >= MAX_LANGUAGES) {
      throw new BadRequestException(
        `You can list at most ${MAX_LANGUAGES} languages`,
      );
    }
    if (await this.langRepo.exist({ where: { userId, languageKey: key } })) {
      throw new ConflictException('You already added this language');
    }
    const saved = await this.langRepo.save(
      this.langRepo.create({
        userId,
        language_name: name,
        languageKey: key,
        proficiency: data.proficiency,
      }),
    );
    return this.languageView(saved);
  }

  async updateLanguage(userId: number, id: number, data: any) {
    const row = await this.ownLanguage(id, userId);
    const patch: Partial<UserLanguage> = {};
    if (data.language_name !== undefined) {
      const name = this.cleanLanguageName(data.language_name);
      const key = name.toLowerCase();
      if (key !== row.languageKey) {
        if (await this.langRepo.exist({ where: { userId, languageKey: key } })) {
          throw new ConflictException('You already added this language');
        }
      }
      patch.language_name = name;
      patch.languageKey = key;
    }
    if (data.proficiency !== undefined) patch.proficiency = data.proficiency;
    await this.langRepo.update(id, patch);
    return this.languageView(await this.ownLanguage(id, userId));
  }

  async removeLanguage(userId: number, id: number) {
    await this.ownLanguage(id, userId);
    await this.langRepo.delete(id);
    return { message: 'Language removed' };
  }

  listMyLanguages(userId: number) {
    return this.languageViews(userId);
  }

  private async ownLanguage(id: number, userId: number) {
    const row = await this.langRepo.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Language not found');
    return row;
  }

  /** "  urdu " -> "Urdu": trimmed, single spaces, first letter capital */
  private cleanLanguageName(raw: unknown) {
    const name = String(raw ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!name) throw new BadRequestException('language_name is required');
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  /** After the 30-day recovery window the row stays, but it is no longer a person. */
  private async anonymizeDeletedAccount(userId: number) {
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
}
