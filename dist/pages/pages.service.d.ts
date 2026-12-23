import { Repository } from 'typeorm';
import { Page } from './entities/page.entity';
import { PageMember } from './entities/page-member.entity';
import { PageInvitation } from './entities/page-invitation.entity';
import { User } from 'src/users/entities/user.entity';
import { AssignableRole, ContentGrant, PagePermission, PageRole } from './page-permissions';
import { PageVerificationService } from './page-verification.service';
import { FollowService } from 'src/follow/follow.service';
import { Post } from 'src/posts/entities/post.entity';
import { City } from 'src/city/entities/city.entity';
export declare class PagesService {
    private readonly pageRepo;
    private readonly memberRepo;
    private readonly inviteRepo;
    private readonly userRepo;
    private readonly verificationService;
    private readonly followService;
    private readonly postRepo;
    private readonly cityRepo;
    constructor(pageRepo: Repository<Page>, memberRepo: Repository<PageMember>, inviteRepo: Repository<PageInvitation>, userRepo: Repository<User>, verificationService: PageVerificationService, followService: FollowService, postRepo: Repository<Post>, cityRepo: Repository<City>);
    roleOf(page: Page, userId: number): PageRole | null;
    storedGrants(page: Page, userId: number): ContentGrant[] | null;
    requirePage(id: number): Promise<Page>;
    requirePermission(pageId: number, userId: number, permission: PagePermission, action?: string): Promise<{
        page: Page;
        role: PageRole;
    }>;
    requireContentGrant(pageId: number, userId: number, grant: ContentGrant, action?: string): Promise<{
        page: Page;
        role: PageRole;
    }>;
    lookupInviteMatch(requesterId: number, raw: string, pageIdRaw: unknown): Promise<{
        match: {
            name: string;
            username: string;
            avatar: string;
        };
    }>;
    getRoles(): {
        contentAccessVersion: number;
        assignable: readonly ["admin", "editor", "content_manager"];
        contentGrants: readonly ["profile", "text", "photos", "videos", "comment_as_page"];
        roles: {
            [k: string]: {
                label: string;
                permissions: readonly ("page.edit" | "page.delete" | "members.view" | "members.invite" | "members.remove" | "members.change_role" | "jobs.manage" | "applications.manage" | "ratings.give" | "posts.manage" | "analytics.view" | "verification.submit" | "verification.view")[];
                contentGrants: ("text" | "profile" | "photos" | "videos" | "comment_as_page")[];
                optionalGrants: string[];
            };
        };
        allPermissions: readonly ["page.edit", "page.delete", "members.view", "members.invite", "members.remove", "members.change_role", "jobs.manage", "applications.manage", "ratings.give", "posts.manage", "analytics.view", "verification.submit", "verification.view"];
        rules: string[];
    };
    private assertUsernameFormat;
    private usernameIsTaken;
    usernameAvailability(raw: string): Promise<{
        username: string;
        available: boolean;
    }>;
    private applyCity;
    createPage(data: any, userId: number): Promise<{
        message: string;
        data: Record<string, any>;
    }>;
    getPages(query: any, userId: number): Promise<{
        data: {
            isFollowing: boolean;
        }[];
        total: number;
        totalPages: number;
        currentPage: number;
    }>;
    getPageById(id: number, userId: number): Promise<{
        posts: number;
        reels: number;
        isFollowing: boolean;
    }>;
    updatePage(id: number, data: any, userId: number): Promise<{
        message: string;
        data: {
            posts: number;
            reels: number;
            isFollowing: boolean;
        };
    }>;
    deletePage(id: number, userId: number): Promise<{
        message: string;
    }>;
    listMembers(pageId: number, requesterId: number): Promise<{
        userId: number;
        role: "owner" | "admin" | "editor" | "content_manager";
        roleLabel: string;
        grants: ("text" | "profile" | "photos" | "videos" | "comment_as_page")[];
        joinedAt: Date;
        isOwner: boolean;
        name: string;
        username: string;
        profile_photo: string;
    }[]>;
    changeMemberRole(pageId: number, targetUserId: number, newRole: AssignableRole, grantsInput: unknown, requesterId: number): Promise<{
        message: string;
        data: {
            pageId: number;
            userId: number;
            role: "admin" | "editor" | "content_manager";
            roleLabel: string;
            grants: ("text" | "profile" | "photos" | "videos" | "comment_as_page")[];
        };
    }>;
    grantsForRole(role: AssignableRole, input: unknown, provided: boolean): ContentGrant[] | null;
    assertCanAssign(actor: PageRole, target: AssignableRole): void;
    removeMember(pageId: number, targetUserId: number, requesterId: number): Promise<{
        message: string;
    }>;
    leavePage(pageId: number, userId: number): Promise<{
        message: string;
    }>;
    listOwnedPages(userId: number): Promise<Page[]>;
    transferOwnership(pageId: number, ownerId: number, newOwnerId: number): Promise<{
        message: string;
        pageId: number;
        ownerId: number;
        previousOwnerRole: string;
    }>;
}
