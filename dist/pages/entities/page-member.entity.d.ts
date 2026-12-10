import { User } from 'src/users/entities/user.entity';
import { Page } from './page.entity';
import type { ContentGrant, PageRole } from '../page-permissions';
export declare class PageMember {
    id: number;
    pageId: number;
    page: Page;
    userId: number;
    user: User;
    role: PageRole;
    grants: ContentGrant[] | null;
    createdAt: Date;
}
