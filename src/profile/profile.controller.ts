import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import Joi from 'joi';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { JoiValidationPipe } from 'src/common/pipes/joi-validation.pipe';
import { LANGUAGE_LEVELS } from 'src/users/entities/user-language.entity';
import { ProfileService } from './profile.service';

const str = (max: number) => Joi.string().trim().max(max);
const url = () => Joi.string().trim().uri().max(500);
const year = () =>
  Joi.string()
    .pattern(/^\d{4}$/)
    .messages({ 'string.pattern.base': 'must be a 4-digit year' });

const profileSchema = Joi.object({
  headline: str(220).allow('', null),
  about: Joi.string().trim().max(3000).allow('', null),
  profile_photo: url().allow('', null),
  cover_photo: url().allow('', null),
  full_name: str(150).allow(null),
  city: str(100).allow(null),
  state: str(100).allow(null),
  contact_country: str(100).allow(null),
  skills: Joi.array().items(str(50)).max(50).allow(null),
  technical_skills: Joi.array().items(str(50)).max(50).allow(null),
  soft_skills: Joi.array().items(str(50)).max(50).allow(null),
  linkedin_url: url().allow('', null),
  github_url: url().allow('', null),
  portfolio_url: url().allow('', null),
  behance_url: url().allow('', null),
  facebook_url: url().allow('', null),
  instagram_url: url().allow('', null),
  twitter_url: url().allow('', null),
  youtube_url: url().allow('', null),
  open_to_work: Joi.boolean(),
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
  pageId: Joi.number().integer().positive().allow(null),
  designation: str(150),
  department: str(100).allow(null, ''),
  employment_type: Joi.string()
    .valid(...EMPLOYMENT_TYPES)
    .allow(null, ''),
  location: str(150).allow(null, ''),
  from_date: Joi.date(),
  to_date: Joi.date().allow(null),
  currently_working: Joi.boolean(),
  key_responsibilities: Joi.string().trim().max(3000).allow('', null),
  experience_certificate: url().allow('', null),
};
const experienceCreate = Joi.object({
  ...experienceFields,
  designation: str(150).required(),
  from_date: Joi.date().required(),
});
const experienceUpdate = Joi.object(experienceFields).min(1);

const educationFields = {
  institution_name: str(200),
  highest_qualification: str(150).allow(null, ''),
  field_of_study: str(150).allow(null, ''),
  start_year: year().allow(null, ''),
  graduation_year: Joi.string().trim().max(10).allow(null, ''),
  gpa_or_grade: str(30).allow(null, ''),
  description: Joi.string().trim().max(2000).allow(null, ''),
  degree_document: url().allow('', null),
};
const educationCreate = Joi.object({
  ...educationFields,
  institution_name: str(200).required(),
});
const educationUpdate = Joi.object(educationFields).min(1);

const certificationFields = {
  certification_name: str(200),
  issuing_institution: str(200).allow(null, ''),
  certification_date: Joi.date().allow(null),
  expiry_date: Joi.date().allow(null),
  credential_id: str(100).allow(null, ''),
  credential_url: url().allow('', null),
  certificate_file: url().allow('', null),
};
const certificationCreate = Joi.object({
  ...certificationFields,
  certification_name: str(200).required(),
});
const certificationUpdate = Joi.object(certificationFields).min(1);

const languageName = () => Joi.string().trim().min(2).max(60);
const languageLevel = () => Joi.string().valid(...LANGUAGE_LEVELS);
const languageCreate = Joi.object({
  language_name: languageName().required(),
  proficiency: languageLevel().required(),
});
const languageUpdate = Joi.object({
  language_name: languageName(),
  proficiency: languageLevel(),
}).min(1);

const body = (schema: Joi.ObjectSchema) => Body(new JoiValidationPipe(schema));

const fieldErrorExample = {
  statusCode: 400,
  error: 'Bad Request',
  message: 'Validation failed',
  errors: [{ field: 'to_date', message: 'to_date cannot be before from_date' }],
};

const profileResponse = {
  type: 'object',
  description:
    'Same document from GET /users/me, GET /users/me/profile, and GET /users/{id}/profile. Public callers do not receive `private`, `deletion`, grades, or document URLs. Ratings and counts are numbers. Lists are arrays, never null. Dates are YYYY-MM-DD. `joinedAt` is ISO-8601.',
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
      description:
        'Current employment first, then previous employment from newest end date to oldest. Each row has `id`. `experience_certificate` is owner-only.',
      items: { type: 'object' },
    },
    education: {
      type: 'array',
      description:
        'Newest graduation year first. Each row has `id`. `gpa_or_grade` and `degree_document` are owner-only.',
      items: { type: 'object' },
    },
    certifications: {
      type: 'array',
      description:
        'Newest issue date first. Each row has `id`. `certificate_file` is owner-only. `expiry_date` is nullable.',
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
      description:
        'Owner only. Null unless deletion was confirmed. `recoverableUntil` is 30 days after `requestedAt`.',
    },
  },
};

/** LinkedIn-style profile: headline, about, skills, experience, education, certifications, languages, links */
@ApiTags('Profile')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Throttle({ default: { limit: 300, ttl: 60000 } })
@Controller('users')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  // static `me/...` routes first so `:userId` never swallows them

  @Get('me')
  @ApiOperation({
    summary: 'My account profile',
    description:
      'Same document as `GET /users/me/profile`. Contact details are inside `private`. Bank details, grades on other people, and uploaded documents of other people are never included.',
  })
  @ApiOkResponse({ schema: profileResponse })
  me(@Req() req: any) {
    return this.profile.getProfile(req.user.id, req.user.id);
  }

  @Get('me/profile')
  @ApiOperation({
    summary: 'My full profile',
    description:
      'Same shape as `GET /users/me` and the public profile, plus a `private` block (email, phone, DOB, address), my grades, and my document links. Bank details are not included. Send only changed fields on PATCH; `null` clears an optional field.',
  })
  @ApiOkResponse({ schema: profileResponse })
  myProfile(@Req() req: any) {
    return this.profile.getProfile(req.user.id, req.user.id);
  }

  @Patch('me/profile')
  @ApiOperation({
    summary: 'Edit my profile',
    description:
      'Updates only the fields you send. `null` clears an optional text, photo, link, or skill list. Experience, education, certifications, and languages have their own endpoints. Email, phone, and username have their own flows. Gender and date of birth are cleared with `null` on `PATCH /users/me`. A bad value returns `errors: [{ field, message }]`.',
  })
  @ApiResponse({ status: 400, schema: { example: fieldErrorExample } })
  @ApiBody({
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
  })
  updateProfile(@body(profileSchema) data: any, @Req() req: any) {
    return this.profile.updateProfile(req.user.id, data);
  }

  // ── experience ──

  @Post('me/experience')
  @ApiOperation({
    summary: 'Add work experience',
    description:
      '`designation` and `from_date` required; `company_name` or a JobsLoot `pageId`. `to_date` is required unless `currently_working` is true, and it cannot be before `from_date` (`errors[].field` = `to_date`). `null` clears `to_date` only when `currently_working` is true.',
  })
  @ApiResponse({ status: 400, schema: { example: fieldErrorExample } })
  @ApiBody({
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
  })
  addExperience(@body(experienceCreate) data: any, @Req() req: any) {
    return this.profile.addExperience(req.user.id, data);
  }

  @Patch('me/experience/:id')
  @ApiOperation({
    summary: 'Edit an experience (send only what changes)',
    description:
      'Send only the fields that changed. Omitted fields stay as they are. `null` clears `department`, `employment_type`, `location`, `key_responsibilities`, `experience_certificate`, and `pageId`. `to_date` can be `null` only when `currently_working` is true. `designation`, `from_date`, and the company (`company_name` or `pageId`) cannot be cleared. The response is the saved row.',
  })
  @ApiOkResponse({ schema: { type: 'object' } })
  @ApiResponse({ status: 400, schema: { example: fieldErrorExample } })
  @ApiBody({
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
  })
  updateExperience(
    @Param('id', ParseIntPipe) id: number,
    @body(experienceUpdate) data: any,
    @Req() req: any,
  ) {
    return this.profile.updateExperience(req.user.id, id, data);
  }

  @Delete('me/experience/:id')
  @ApiOperation({ summary: 'Remove an experience' })
  removeExperience(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.profile.removeExperience(req.user.id, id);
  }

  // ── education ──

  @Post('me/education')
  @ApiOperation({
    summary: 'Add education',
    description:
      '`institution_name` required. `graduation_year` cannot be before `start_year`. `null` clears an optional year, grade, description, or document. The saved row includes every field plus `id`.',
  })
  @ApiResponse({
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
  })
  @ApiBody({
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
  })
  addEducation(@body(educationCreate) data: any, @Req() req: any) {
    return this.profile.addEducation(req.user.id, data);
  }

  @Patch('me/education/:id')
  @ApiOperation({
    summary: 'Edit an education entry',
    description:
      'Send only the fields that changed. `null` clears `highest_qualification`, `field_of_study`, `start_year`, `graduation_year`, `gpa_or_grade`, `description`, and `degree_document`. `institution_name` cannot be cleared. `graduation_year` cannot be before `start_year`.',
  })
  @ApiOkResponse({ schema: { type: 'object' } })
  @ApiResponse({ status: 400, schema: { example: fieldErrorExample } })
  @ApiBody({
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
  })
  updateEducation(
    @Param('id', ParseIntPipe) id: number,
    @body(educationUpdate) data: any,
    @Req() req: any,
  ) {
    return this.profile.updateEducation(req.user.id, id, data);
  }

  @Delete('me/education/:id')
  @ApiOperation({ summary: 'Remove an education entry' })
  removeEducation(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.profile.removeEducation(req.user.id, id);
  }

  // ── certifications ──

  @Post('me/certifications')
  @ApiOperation({
    summary: 'Add a certification',
    description:
      '`certification_name` required. `expiry_date` is nullable and cannot be before `certification_date`. The saved row includes credential id, credential URL, dates, and `id`. `certificate_file` is returned only to the owner.',
  })
  @ApiResponse({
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
  })
  @ApiBody({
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
  })
  addCertification(@body(certificationCreate) data: any, @Req() req: any) {
    return this.profile.addCertification(req.user.id, data);
  }

  @Patch('me/certifications/:id')
  @ApiOperation({
    summary: 'Edit a certification',
    description:
      'Send only the fields that changed. `null` clears `issuing_institution`, `certification_date`, `expiry_date`, `credential_id`, `credential_url`, and `certificate_file`. `certification_name` cannot be cleared. `expiry_date` cannot be before `certification_date`.',
  })
  @ApiOkResponse({ schema: { type: 'object' } })
  @ApiResponse({ status: 400, schema: { example: fieldErrorExample } })
  @ApiBody({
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
  })
  updateCertification(
    @Param('id', ParseIntPipe) id: number,
    @body(certificationUpdate) data: any,
    @Req() req: any,
  ) {
    return this.profile.updateCertification(req.user.id, id, data);
  }

  @Delete('me/certifications/:id')
  @ApiOperation({ summary: 'Remove a certification' })
  removeCertification(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.profile.removeCertification(req.user.id, id);
  }

  // ── languages ──

  @Get('me/languages')
  @ApiOperation({
    summary: 'My languages',
    description:
      'Same list as `languages` on the profile: best spoken first. Levels: `basic`, `conversational`, `fluent`, `native`.',
  })
  myLanguages(@Req() req: any) {
    return this.profile.listMyLanguages(req.user.id);
  }

  @Post('me/languages')
  @ApiOperation({
    summary: 'Add a language',
    description:
      'Both fields required. `language_name` is free text (trimmed, first letter capital); adding the same language twice is 409 (any letter case). Up to 20 languages. This is the profile list, not the app language.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['language_name', 'proficiency'],
      properties: {
        language_name: { type: 'string', example: 'Urdu' },
        proficiency: {
          type: 'string',
          enum: [...LANGUAGE_LEVELS],
          example: 'native',
        },
      },
    },
  })
  addLanguage(@body(languageCreate) data: any, @Req() req: any) {
    return this.profile.addLanguage(req.user.id, data);
  }

  @Patch('me/languages/:id')
  @ApiOperation({
    summary: 'Edit a language (name and / or level)',
    description:
      'Send `language_name`, `proficiency`, or both. Neither field can be cleared: omit a field to leave it unchanged. Levels: `basic`, `conversational`, `fluent`, `native`. A duplicate name is 409.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        language_name: { type: 'string' },
        proficiency: { type: 'string' },
      },
    },
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        language_name: { type: 'string', example: 'Urdu' },
        proficiency: {
          type: 'string',
          enum: [...LANGUAGE_LEVELS],
          example: 'fluent',
        },
      },
    },
  })
  updateLanguage(
    @Param('id', ParseIntPipe) id: number,
    @body(languageUpdate) data: any,
    @Req() req: any,
  ) {
    return this.profile.updateLanguage(req.user.id, id, data);
  }

  @Delete('me/languages/:id')
  @ApiOperation({ summary: 'Remove a language' })
  removeLanguage(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.profile.removeLanguage(req.user.id, id);
  }

  // ── someone else's profile (declared last) ──

  @Get(':userId/profile')
  @ApiOperation({
    summary: 'Public profile of a user',
    description:
      'Same document as `GET /users/me`, without `private`, `deletion`, grades, bank details, contact details, or uploaded documents. `shareUrl` is the permanent `https://jobsloot.com/users/{id}` link. A profile scheduled for deletion returns 404.',
  })
  @ApiOkResponse({ schema: profileResponse })
  userProfile(@Param('userId', ParseIntPipe) userId: number, @Req() req: any) {
    return this.profile.getProfile(userId, req.user.id);
  }
}
