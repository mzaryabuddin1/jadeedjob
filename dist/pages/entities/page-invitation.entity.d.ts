import { Page } from './page.entity';
import type { AssignableRole, ContentGrant } from '../page-permissions';
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
export declare class PageInvitation {
    id: number;
    pageId: number;
    page: Page;
    invitedUserId: number;
    invitedBy: number;
    role: AssignableRole;
    grants: ContentGrant[] | null;
    status: InvitationStatus;
    expiresAt: Date;
    respondedAt: Date | null;
    createdAt: Date;
}
