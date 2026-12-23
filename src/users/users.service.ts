import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { FirebaseService } from 'src/firebase/firebase.service';
import {
  USERNAME_COOLDOWN_DAYS,
  USERNAME_COOLDOWN_MS,
  USERNAME_PATTERN,
  USERNAME_RULES_TEXT,
  normalizeUsername,
} from './username.util';
import {
  NotificationSettings,
  resolveNotificationSettings,
} from 'src/notification/notification-settings';
import { PagesService } from 'src/pages/pages.service';
import { OtpService } from 'src/otp/otp.service';
import { validationFailed } from 'src/common/field-error';
import {
  ACCOUNT_RECOVERY_DAYS,
  ACCOUNT_RECOVERY_MS,
  pageShareUrl,
} from 'src/common/share-url';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private firebaseService: FirebaseService, // 👈 add this
    private readonly pagesService: PagesService,
    private readonly otpService: OtpService,
  ) {}

  async getUserById(id: number) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['country', 'language', 'cityEntity'],
    });

    if (!user) throw new NotFoundException('User not found');

    return user;
  }

  async updateUser(id: number, data: any) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['country', 'language', 'cityEntity'],
    });
    if (!user) throw new NotFoundException('User not found');

    Object.assign(user, data);

    return this.userRepo.save(user);
  }

  async findUsersByIds(ids: number[]) {
    return this.userRepo.find({
      where: { id: In(ids) },
    });
  }

  async getUserPreference(userId: number) {
    // Select only this column. Loading the user entity pulls every eager
    // relation, and a missing row used to throw on `user.filter_preferences`.
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'filter_preferences'],
    });
    if (!user) throw new NotFoundException('User not found');

    const data = (user.filter_preferences ?? [])
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);
    return { data };
  }

  async getNotificationSettings(userId: number): Promise<NotificationSettings> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'notification_settings'],
    });
    if (!user) throw new NotFoundException('User not found');

    return resolveNotificationSettings(user.notification_settings);
  }

  async updateNotificationSettings(
    userId: number,
    patch: Partial<NotificationSettings>,
  ): Promise<NotificationSettings> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'email', 'notification_settings'],
    });
    if (!user) throw new NotFoundException('User not found');

    if (patch.email === true && !user.email) {
      throw new BadRequestException(
        'Add an email to your account before enabling email notifications',
      );
    }

    const next = {
      ...resolveNotificationSettings(user.notification_settings),
      ...patch,
    };

    await this.userRepo.update({ id: userId }, { notification_settings: next });
    return next;
  }

  // ────────────────────────────────────────────────
  // USERNAME
  // ────────────────────────────────────────────────

  /** When the user may change the username next (null = right now) */
  private nextUsernameChangeAt(changedAt: Date | null): Date | null {
    if (!changedAt) return null;
    const next = new Date(new Date(changedAt).getTime() + USERNAME_COOLDOWN_MS);
    return next.getTime() > Date.now() ? next : null;
  }

  async getUsernameInfo(userId: number) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'username', 'usernameChangedAt'],
    });
    if (!user) throw new NotFoundException('User not found');

    const next = this.nextUsernameChangeAt(user.usernameChangedAt);
    return {
      username: user.username,
      canChangeNow: !next,
      nextChangeAt: next,
      cooldownDays: USERNAME_COOLDOWN_DAYS,
    };
  }

  async checkUsernameAvailable(
    userId: number,
    raw: string,
    purpose?: 'claim_username',
  ) {
    const username = normalizeUsername(raw);
    if (!USERNAME_PATTERN.test(username)) {
      const invalid = {
        username,
        valid: false,
        available: false,
        reason: USERNAME_RULES_TEXT,
      };
      if (purpose === 'claim_username') {
        return {
          username: invalid.username,
          valid: invalid.valid,
          available: invalid.available,
          reason: invalid.reason,
        };
      }
      return invalid;
    }

    const owner = await this.userRepo
      .createQueryBuilder('u')
      .select(['u.id'])
      .where('LOWER(u.username) = :username', { username })
      .getOne();
    if (purpose === 'claim_username') {
      return {
        username,
        valid: true,
        available: !owner,
      };
    }
    if (owner?.id === userId) {
      return {
        username,
        valid: true,
        available: false,
        reason: 'This is already your username',
      };
    }
    if (owner) {
      return {
        username,
        valid: true,
        available: false,
        reason: 'Username already taken',
      };
    }
    return { username, valid: true, available: true };
  }

  /**
   * First change is instant; after that one change every 7 days
   * (counted from the last change the user made themselves).
   */
  async changeUsername(userId: number, raw: string) {
    const username = normalizeUsername(raw);
    if (!USERNAME_PATTERN.test(username)) {
      throw new BadRequestException(USERNAME_RULES_TEXT);
    }

    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'username', 'usernameChangedAt'],
    });
    if (!user) throw new NotFoundException('User not found');

    if (user.username?.toLowerCase() === username) {
      validationFailed([
        { field: 'username', message: 'This is already your username' },
      ]);
    }

    const next = this.nextUsernameChangeAt(user.usernameChangedAt);
    if (next) {
      const nextChangeAt = next.toISOString();
      throw new BadRequestException({
        message: `You can change your username once every ${USERNAME_COOLDOWN_DAYS} days. Next change available at ${nextChangeAt}`,
        nextChangeAt,
        errors: [
          {
            field: 'username',
            message: `You can change your username again at ${nextChangeAt}`,
          },
        ],
      });
    }

    const taken = await this.userRepo
      .createQueryBuilder('u')
      .select(['u.id'])
      .where('LOWER(u.username) = :username', { username })
      .getOne();
    if (taken && taken.id !== userId) {
      throw new ConflictException({
        message: 'Username already taken',
        code: 'USERNAME_TAKEN',
        field: 'username',
        errors: [{ field: 'username', message: 'Username already taken' }],
      });
    }

    const changedAt = new Date();
    try {
      await this.userRepo.update(
        { id: userId },
        { username, usernameChangedAt: changedAt },
      );
    } catch (err: any) {
      // two people grabbing the same name at once: the unique index wins
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new ConflictException({
          message: 'Username already taken',
          code: 'USERNAME_TAKEN',
          field: 'username',
          errors: [{ field: 'username', message: 'Username already taken' }],
        });
      }
      throw err;
    }

    return {
      message: 'Username updated',
      username,
      canChangeNow: false,
      nextChangeAt: new Date(changedAt.getTime() + USERNAME_COOLDOWN_MS),
      cooldownDays: USERNAME_COOLDOWN_DAYS,
    };
  }

  async updateUserFilterPreferences(userId: number, newFilters: number[]) {
    const unique = [...new Set(newFilters.map(Number))].filter(
      (n) => !Number.isNaN(n) && n > 0,
    );

    if (unique.length < 4) {
      throw new BadRequestException('Select at least 4 filter preferences');
    }
    if (unique.length > 30) {
      throw new BadRequestException(
        'You can select at most 30 filter preferences',
      );
    }

    const user = await this.userRepo
      .createQueryBuilder('u')
      .select(['u.id', 'u.filter_preferences', 'u.fcmTokens'])
      .where('u.id = :userId', { userId })
      .getOne();

    if (!user) return;

    const oldFilters = user.filter_preferences || [];

    // update in DB
    user.filter_preferences = unique;
    await this.userRepo.save(user);

    // sync Firebase topics for all user's tokens
    for (const token of user.fcmTokens || []) {
      await this.firebaseService.updateFilterSubscriptions(
        token,
        oldFilters,
        unique,
      );
    }

    return user;
  }

  private deletionKey(userId: number) {
    return `delete-account:${userId}`;
  }

  async sendDeletionOtp(userId: number) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'phone'],
    });
    if (!user) throw new NotFoundException('User not found');
    if (!user.phone) {
      validationFailed([
        {
          field: 'phone',
          message: 'Add a phone number before deleting this account',
        },
      ]);
    }
    const otp = this.otpService.generateOTP(this.deletionKey(userId), { userId }, 'phone');
    return {
      message: 'OTP sent to your phone',
      expiresInSeconds: 300,
      otp,
    };
  }

  async confirmDeletion(
    userId: number,
    code: string,
    transfers: { pageId: number; userId: number }[],
  ) {
    const key = this.deletionKey(userId);
    const entry = this.otpService.getOtpEntry(key);
    if (
      !entry ||
      entry.used ||
      entry.code !== String(code).trim() ||
      entry.expiresAt.getTime() < Date.now()
    ) {
      validationFailed([
        { field: 'code', message: 'Invalid or expired code' },
      ]);
    }

    const owned = await this.pagesService.listOwnedPages(userId);
    const nextOwner = new Map(transfers.map((t) => [Number(t.pageId), Number(t.userId)]));
    const missing = owned.filter((page) => !nextOwner.has(page.id));
    if (missing.length) {
      throw new ConflictException({
        message: 'Transfer ownership of these pages before deleting the account',
        code: 'PAGE_OWNERSHIP_CONFLICT',
        pages: missing.map((page) => ({
          id: page.id,
          page_name: page.page_name,
          username: page.username,
          shareUrl: pageShareUrl(page.id),
        })),
      });
    }

    for (const page of owned) {
      await this.pagesService.transferOwnership(
        page.id,
        userId,
        nextOwner.get(page.id) as number,
      );
    }

    const requestedAt = new Date();
    await this.userRepo.update(userId, { deletionRequestedAt: requestedAt });
    this.otpService.deleteOtp(key);
    const recoverableUntil = new Date(requestedAt.getTime() + ACCOUNT_RECOVERY_MS);
    return {
      message: 'Account scheduled for deletion',
      requestedAt: requestedAt.toISOString(),
      recoverableUntil: recoverableUntil.toISOString(),
      recoveryDays: ACCOUNT_RECOVERY_DAYS,
      behavior:
        'The public profile is hidden immediately. The account can be restored with POST /users/me/deletion/cancel until recoverableUntil. After that it is anonymized and cannot be restored. Owned pages must be transferred before this call succeeds.',
    };
  }

  async cancelDeletion(userId: number) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'deletionRequestedAt', 'isBanned'],
    });
    if (!user) throw new NotFoundException('User not found');
    if (!user.deletionRequestedAt) {
      return { message: 'This account is not scheduled for deletion' };
    }
    const purgeAt = new Date(
      new Date(user.deletionRequestedAt).getTime() + ACCOUNT_RECOVERY_MS,
    );
    if (purgeAt.getTime() <= Date.now() || user.isBanned) {
      throw new GoneException(
        'The 30-day recovery window has ended. This account can no longer be restored',
      );
    }
    await this.userRepo.update(userId, { deletionRequestedAt: null });
    return { message: 'Account deletion cancelled' };
  }
}
