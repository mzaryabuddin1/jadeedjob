import { Repository } from 'typeorm';
import { RevokedToken } from './entities/revoked-token.entity';
export declare class SessionService {
    private readonly repo;
    constructor(repo: Repository<RevokedToken>);
    hash(token: string): string;
    isRevoked(token: string): Promise<boolean>;
    revoke(userId: number, token: string): Promise<void>;
}
