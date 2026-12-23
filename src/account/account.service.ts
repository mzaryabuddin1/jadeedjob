import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FirebaseService } from 'src/firebase/firebase.service';
import { User } from 'src/users/entities/user.entity';
import { LegalAcceptance } from './entities/legal-acceptance.entity';
import { PushDevice } from './entities/push-device.entity';

/** Bump a version when that policy text changes. The app must re-accept. */
export const CURRENT_POLICIES = [
  { key: 'terms', title: 'Terms of use', version: '2026-12-01' },
  { key: 'privacy', title: 'Privacy policy', version: '2026-12-01' },
] as const;

@Injectable()
export class AccountService {
  constructor(
    @InjectRepository(LegalAcceptance)
    private readonly legal: Repository<LegalAcceptance>,
    @InjectRepository(PushDevice)
    private readonly devices: Repository<PushDevice>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly firebase: FirebaseService,
  ) {}

  async legalStatus(userId: number) {
    const rows = await this.legal.find({
      where: { userId },
      order: { id: 'DESC' },
    });
    const policies = CURRENT_POLICIES.map((policy) => {
      const accepted = rows.find(
        (row) => row.policyKey === policy.key && row.version === policy.version,
      );
      const latest = rows.find((row) => row.policyKey === policy.key);
      return {
        key: policy.key,
        title: policy.title,
        version: policy.version,
        acceptedVersion: latest?.version ?? null,
        acceptedAt: accepted?.acceptedAt ?? null,
        needsReacceptance: !accepted,
      };
    });
    return {
      policies,
      needsReacceptance: policies.some((policy) => policy.needsReacceptance),
    };
  }

  async acceptLegal(
    userId: number,
    items: { key: string; version: string }[],
  ) {
    if (!items.length) {
      throw new BadRequestException('Send the policies being accepted');
    }
    for (const item of items) {
      const current = CURRENT_POLICIES.find((policy) => policy.key === item.key);
      if (!current) {
        throw new BadRequestException(`Unknown policy ${item.key}`);
      }
      if (current.version !== item.version) {
        throw new BadRequestException(
          `${item.key} version ${item.version} is not the current version ${current.version}`,
        );
      }
      const exists = await this.legal.exist({
        where: { userId, policyKey: item.key, version: item.version },
      });
      if (!exists) {
        await this.legal.insert({
          userId,
          policyKey: item.key,
          version: item.version,
        });
      }
    }
    await this.users.update(userId, { terms_and_condition: true });
    return this.legalStatus(userId);
  }

  private deviceView(row: PushDevice) {
    return {
      installationId: row.installationId,
      platform: row.platform,
      updatedAt: row.updatedAt,
    };
  }

  async listDevices(userId: number) {
    const rows = await this.devices.find({
      where: { userId },
      order: { id: 'DESC' },
    });
    return { data: rows.map((row) => this.deviceView(row)) };
  }

  async registerDevice(
    userId: number,
    installationId: string,
    fcmToken: string,
    platform?: string,
  ) {
    const install = installationId.trim();
    const token = fcmToken.trim();
    if (!install || !token) {
      throw new BadRequestException('installationId and fcmToken are required');
    }
    let row = await this.devices.findOne({
      where: { userId, installationId: install },
    });
    if (row) {
      row.fcmToken = token;
      row.platform = platform?.trim() || row.platform;
    } else {
      row = this.devices.create({
        userId,
        installationId: install,
        fcmToken: token,
        platform: platform?.trim() || null,
      });
    }
    await this.devices.save(row);
    await this.syncTokens(userId);
    return this.deviceView(row);
  }

  async refreshDevice(userId: number, installationId: string, fcmToken: string) {
    const row = await this.devices.findOne({
      where: { userId, installationId },
    });
    if (!row) throw new NotFoundException('Device not found');
    const token = fcmToken.trim();
    if (!token) throw new BadRequestException('fcmToken is required');
    row.fcmToken = token;
    await this.devices.save(row);
    await this.syncTokens(userId);
    return this.deviceView(row);
  }

  async removeDevice(userId: number, installationId: string) {
    const row = await this.devices.findOne({
      where: { userId, installationId },
    });
    if (!row) throw new NotFoundException('Device not found');
    await this.devices.delete(row.id);
    const stillUsed = await this.devices.exist({
      where: { userId, fcmToken: row.fcmToken },
    });
    if (!stillUsed) {
      const user = await this.users.findOne({
        where: { id: userId },
        select: ['id', 'fcmTokens'],
      });
      if (user) {
        user.fcmTokens = (user.fcmTokens || []).filter(
          (token) => token !== row.fcmToken,
        );
        await this.users.save(user);
      }
    }
    return { message: 'Device removed' };
  }

  /** Keep users.fcmTokens equal to the tokens of registered devices. */
  private async syncTokens(userId: number) {
    const user = await this.users.findOne({
      where: { id: userId },
      select: ['id', 'fcmTokens', 'filter_preferences'],
    });
    if (!user) return;
    const rows = await this.devices.find({ where: { userId } });
    const deviceTokens = rows.map((row) => row.fcmToken).filter(Boolean);
    const previous = user.fcmTokens || [];
    // Keep tokens that login already stored. Device registration adds to that list.
    const next = [...new Set([...previous, ...deviceTokens])];
    user.fcmTokens = next;
    await this.users.save(user);
    const filters = user.filter_preferences || [];
    for (const token of next.filter((token) => !previous.includes(token))) {
      if (filters.length) await this.firebase.subscribeTokenToFilters(token, filters);
    }
  }
}
