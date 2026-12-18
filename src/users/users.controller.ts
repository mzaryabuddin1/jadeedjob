import {
  BadRequestException,
  Controller,
  Patch,
  Body,
  UseGuards,
  Req,
  NotFoundException,
  UsePipes,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Request } from 'express';
import * as Joi from 'joi';
import { JoiValidationPipe } from 'src/common/pipes/joi-validation.pipe';
import { AuthService } from 'src/auth/auth.service';
import { FirebaseService } from 'src/firebase/firebase.service';
import { USERNAME_RULES_TEXT } from './username.util';
import { PagesService } from 'src/pages/pages.service';

@ApiTags('Users')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private firebaseService: FirebaseService, // 👈 add this
    private readonly pagesService: PagesService,
  ) {}

  @Patch('me')
  @ApiOperation({
    summary: 'Update my profile',
    description:
      'Email/phone cannot be changed here — use `/auth/update-email/*` and `/auth/kyc/*`. `filter_preferences`: min **4**, max **30** unique filter ids (drives preferred-first order on `GET /filters`).',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        password: {
          type: 'string',
          description:
            'Min 6; must include uppercase, lowercase, number, special char',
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
  })
  @UsePipes(
    new JoiValidationPipe(
      Joi.object({
        firstName: Joi.string().optional(),
        lastName: Joi.string().optional(),
        password: Joi.string()
          .min(6)
          .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/)
          .message(
            'Password must include uppercase, lowercase, number, and special character',
          )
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
      }),
    ),
  )
  async updateMe(@Req() req: Request, @Body() body: any) {
    const userId = (req.user as any)?.id;
    if (!userId) throw new NotFoundException('User not found or unauthorized');

    // Extract filter_preferences if present
    let newFilterPreferences: number[] | undefined;
    if (Array.isArray(body.filter_preferences)) {
      newFilterPreferences = body.filter_preferences;
      delete body.filter_preferences; // avoid double handling in usersService
    }

    // Remove forbidden fields (email/phone via dedicated OTP flows)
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
      'username', // use PATCH /users/me/username (7-day rule)
      'usernameChangedAt',
    ];
    forbidden.forEach((field) => delete body[field]);

    // Password update
    if (body?.password) {
      const { salt, hash } = this.authService.hashPassword(body.password);
      body.passwordHash = hash;
      body.passwordSalt = salt;
      delete body.password;
    }

    // Update normal profile fields
    const updatedUser = await this.usersService.updateUser(userId, body);

    // If filter_preferences changed, update DB + Firebase topics (min 4, max 30)
    if (newFilterPreferences) {
      const saved = await this.usersService.updateUserFilterPreferences(
        userId,
        newFilterPreferences,
      );
      (updatedUser as any).filter_preferences =
        saved?.filter_preferences ?? newFilterPreferences;
    }

    const { passwordHash, passwordSalt, ...safe } = updatedUser as any;
    return {
      message: 'Profile updated successfully',
      user: safe,
    };
  }

  @Post('me/deletion/send-otp')
  @ApiOperation({
    summary: 'Send the account-deletion code',
    description:
      'Sends a code to the phone on the account. Dev code is `123456`, valid for 5 minutes. Confirming does not delete the account yet: it hides the public profile and starts a 30-day recovery window.',
  })
  sendDeletionOtp(@Req() req: any) {
    return this.usersService.sendDeletionOtp(req.user.id);
  }

  @Post('me/deletion/confirm')
  @ApiOperation({
    summary: 'Confirm account deletion',
    description: [
      'Body: `{ code, transfers?: [{ pageId, userId }] }`.',
      'If you own business pages and `transfers` does not name a new owner for every one of them, the response is 409 `PAGE_OWNERSHIP_CONFLICT` with `pages`. Transfer first with `POST /pages/{pageId}/transfer-ownership`, or include the transfers here.',
      'The new owner must already be a member. The previous owner becomes a Page admin.',
      'On success the public profile is hidden immediately. `POST /users/me/deletion/cancel` restores it until `recoverableUntil` (30 days). After that the account is anonymized and cannot be restored.',
    ].join('\n'),
  })
  @ApiBody({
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
  })
  @ApiResponse({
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
  })
  confirmDeletion(
    @Req() req: any,
    @Body(
      new JoiValidationPipe(
        Joi.object({
          code: Joi.string().trim().required(),
          transfers: Joi.array()
            .items(
              Joi.object({
                pageId: Joi.number().integer().positive().required(),
                userId: Joi.number().integer().positive().required(),
              }),
            )
            .default([]),
        }),
      ),
    )
    body: { code: string; transfers?: { pageId: number; userId: number }[] },
  ) {
    return this.usersService.confirmDeletion(
      req.user.id,
      body.code,
      body.transfers ?? [],
    );
  }

  @Post('me/deletion/cancel')
  @ApiOperation({
    summary: 'Cancel account deletion during the 30-day recovery window',
  })
  cancelDeletion(@Req() req: any) {
    return this.usersService.cancelDeletion(req.user.id);
  }

  @Get('me/preferences')
  @ApiOperation({ summary: 'Get my filter preferences' })
  async getMyPreferences(@Req() req: any) {
    return await this.usersService.getUserPreference(req.user.id);
  }

  @Get('me/username')
  @ApiOperation({
    summary: 'Get my username & when I can change it',
    description:
      'Username is auto-generated at registration (first + last name + random string, e.g. `alikhan_k3f9a`). The **first change is instant**; after that **once every 7 days**.',
  })
  async getMyUsername(@Req() req: any) {
    return this.usersService.getUsernameInfo(req.user.id);
  }

  @Patch('me/username')
  @ApiOperation({
    summary: 'Change my username',
    description: [
      'First change is instant; after that **one change every 7 days**. A cooldown is 400 with `nextChangeAt` (ISO-8601) and `errors[].field` = `username`.',
      USERNAME_RULES_TEXT + '.',
      'Uniqueness is checked again on save, case-insensitive (`Ali.Khan` and `ali.khan` are the same). 409 `USERNAME_TAKEN` if another account has it. A leading `@` is ignored.',
    ].join('\n'),
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['username'],
      properties: { username: { type: 'string', example: 'ali.khan' } },
    },
  })
  @UsePipes(
    new JoiValidationPipe(
      Joi.object({
        // format rules are checked in UsersService after normalizing
        // (trim, lowercase, leading "@" removed)
        username: Joi.string().required().messages({
          'string.empty': 'username is required',
        }),
      }),
    ),
  )
  async changeMyUsername(@Req() req: any, @Body() body: { username: string }) {
    return this.usersService.changeUsername(req.user.id, body.username);
  }

  @Get('username-available')
  @ApiOperation({
    summary: 'Check a username, or look up someone to invite',
    description: [
      'Omit `purpose` to keep the original availability response: `{ username, valid, available, reason? }`. That response has no `match`, so it cannot enable Send.',
      '`purpose=claim_username` returns availability only: `{ username, valid, available }` plus `reason` when the format is invalid. It never returns an account id, name, or avatar.',
      '`purpose=invite_member` requires `pageId`. The caller must be allowed to invite on that page. An exact eligible user returns `{ match: { name, username, avatar } }`. Anyone else, including a member, a banned user, yourself, or a pending invite, returns `{ match: null }`. Send still rechecks the permission and eligibility.',
    ].join('\n'),
  })
  @ApiQuery({ name: 'username', required: true, example: 'ali.khan' })
  @ApiQuery({
    name: 'purpose',
    required: false,
    enum: ['claim_username', 'invite_member'],
  })
  @ApiQuery({
    name: 'pageId',
    required: false,
    example: 2,
    description: 'Required when purpose is invite_member',
  })
  async usernameAvailable(
    @Req() req: any,
    @Query('username') username: string,
    @Query('purpose') purpose?: string,
    @Query('pageId') pageId?: string,
  ) {
    if (!purpose) {
      return this.usersService.checkUsernameAvailable(req.user.id, username);
    }
    if (purpose === 'claim_username') {
      return this.usersService.checkUsernameAvailable(
        req.user.id,
        username,
        'claim_username',
      );
    }
    if (purpose === 'invite_member') {
      return this.pagesService.lookupInviteMatch(req.user.id, username, pageId);
    }
    throw new BadRequestException(
      'purpose must be claim_username or invite_member',
    );
  }

  @Get('me/notification-settings')
  @ApiOperation({
    summary: 'Get my notification settings',
    description:
      'Which channels get new-job notifications (jobs in my `filter_preferences`). Defaults: `push: true`, `email: false`.',
  })
  async getNotificationSettings(@Req() req: any) {
    return this.usersService.getNotificationSettings(req.user.id);
  }

  @Patch('me/notification-settings')
  @ApiOperation({
    summary: 'Update my notification settings',
    description: [
      'Send one or more channels; omitted channels keep their value.',
      '- `push`: Firebase push notification to my devices',
      '- `email`: email to my account email (an email must be set on the account)',
      '',
      'More channels can be added later without changing this shape.',
    ].join('\n'),
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        push: { type: 'boolean', example: true },
        email: { type: 'boolean', example: false },
      },
    },
  })
  @UsePipes(
    new JoiValidationPipe(
      Joi.object({
        push: Joi.boolean().optional(),
        email: Joi.boolean().optional(),
      })
        .min(1)
        .messages({ 'object.min': 'Send at least one of: push, email' }),
    ),
  )
  async updateNotificationSettings(
    @Req() req: any,
    @Body() body: { push?: boolean; email?: boolean },
  ) {
    return this.usersService.updateNotificationSettings(req.user.id, body);
  }
}
