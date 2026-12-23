import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { Repository } from 'typeorm';
import { RevokedToken } from './entities/revoked-token.entity';

@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(RevokedToken)
    private readonly repo: Repository<RevokedToken>,
  ) {}

  hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  async isRevoked(token: string) {
    if (!token) return false;
    return this.repo.exist({ where: { tokenHash: this.hash(token) } });
  }

  /** Logout invalidates this token only. Other devices keep their own tokens. */
  async revoke(userId: number, token: string) {
    const tokenHash = this.hash(token);
    if (await this.repo.exist({ where: { tokenHash } })) return;
    await this.repo.insert({ userId, tokenHash });
  }
}
