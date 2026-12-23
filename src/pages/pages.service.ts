import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { Page } from './entities/page.entity';
import { PageMember } from './entities/page-member.entity';
import { PageInvitation } from './entities/page-invitation.entity';
import { Job } from 'src/job/entities/job.entity';
import { User } from 'src/users/entities/user.entity';
import {
  ASSIGNABLE_ROLES,
  AssignableRole,
  CONTENT_ACCESS_VERSION,
  CONTENT_GRANTS,
  ContentGrant,
  PAGE_PERMISSIONS,
  PagePermission,
  PageRole,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  canAssignRole,
  effectiveContentGrants,
  hasContentGrant,
  normalizeGrants,
  roleHasPermission,
} from './page-permissions';
import {
  CLEARABLE_TEXT_FIELDS,
  CREATE_PAGE_FIELDS,
  EDIT_PAGE_FIELDS,
  PROFILE_GRANT_FIELDS,
  toPageView,
} from './page-view';
import {
  USERNAME_PATTERN as USER_USERNAME_PATTERN,
  normalizeUsername,
} from 'src/users/username.util';
import { PageVerificationService } from './page-verification.service';
import { FollowService } from 'src/follow/follow.service';
import { Post, countContent } from 'src/posts/entities/post.entity';
import { City } from 'src/city/entities/city.entity';

/** Letters and numbers, optionally separated by single hyphens. */
const USERNAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const USERNAME_MAX = 40;
const USERNAME_FORMAT_MESSAGE =
  'Username must be letters and numbers, optionally separated by single hyphens.';

function usernameTakenException() {
  return new ConflictException({
    code: 'PAGE_USERNAME_TAKEN',
    field: 'username',
    message: 'That page username is already taken.',
  });
}

function isDuplicateKey(err: unknown) {
  const e = err as { code?: string; driverError?: { code?: string } };
  return e?.code === 'ER_DUP_ENTRY' || e?.driverError?.code === 'ER_DUP_ENTRY';
}

function blankToNull(value: unknown) {
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
}

@Injectable()
export class PagesService {
  constructor(
    @InjectRepository(Page)
    private readonly pageRepo: Repository<Page>,

    @InjectRepository(PageMember)
    private readonly memberRepo: Repository<PageMember>,

    @InjectRepository(PageInvitation)
    private readonly inviteRepo: Repository<PageInvitation>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly verificationService: PageVerificationService,

    private readonly followService: FollowService,

    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,

    @InjectRepository(City)
    private readonly cityRepo: Repository<City>,
  ) {}

  // ────────────────────────────────────────────────
  // ACCESS HELPERS (used here and by the invitation / verification services)
  // ────────────────────────────────────────────────

  /** Role of `userId` on this page: owner, a member role, or null */
  roleOf(page: Page, userId: number): PageRole | null {
    if (page.ownerId === userId) return 'owner';
    return (page.members || []).find((m) => m.userId === userId)?.role ?? null;
  }

  /** Grants stored on the membership. Owner and Page admin do not need any. */
  storedGrants(page: Page, userId: number): ContentGrant[] | null {
    if (page.ownerId === userId) return null;
    return (
      (page.members || []).find((m) => m.userId === userId)?.grants ?? null
    );
  }

  async requirePage(id: number): Promise<Page> {
    const page = await this.pageRepo.findOne({
      where: { id },
      relations: ['members'],
    });
    if (!page) throw new NotFoundException('Page not found');
    return page;
  }

  /** Load the page and make sure the user's role allows `permission` */
  async requirePermission(
    pageId: number,
    userId: number,
    permission: PagePermission,
    action = 'do this',
  ): Promise<{ page: Page; role: PageRole }> {
    const page = await this.requirePage(pageId);
    const role = this.roleOf(page, userId);
    if (!roleHasPermission(role, permission)) {
      throw new ForbiddenException(`Your role on this page cannot ${action}`);
    }
    return { page, role: role as PageRole };
  }

  /** Content grant, including the grants Owner and Page admin have by role. */
  async requireContentGrant(
    pageId: number,
    userId: number,
    grant: ContentGrant,
    action = 'do this',
  ): Promise<{ page: Page; role: PageRole }> {
    const page = await this.requirePage(pageId);
    const role = this.roleOf(page, userId);
    if (!hasContentGrant(role, this.storedGrants(page, userId), grant)) {
      throw new ForbiddenException(`Your role on this page cannot ${action}`);
    }
    return { page, role: role as PageRole };
  }

  /**
   * Exact username for an invitation. Availability-only responses never
   * include this shape. `match` is null unless Send would be allowed.
   */
  async lookupInviteMatch(requesterId: number, raw: string, pageIdRaw: unknown) {
    const pageId = Number(pageIdRaw);
    if (!Number.isInteger(pageId) || pageId < 1) {
      throw new BadRequestException('pageId is required');
    }
    const { page } = await this.requirePermission(
      pageId,
      requesterId,
      'members.invite',
      'invite people',
    );

    const username = normalizeUsername(String(raw ?? ''));
    if (!USER_USERNAME_PATTERN.test(username)) return { match: null };

    const user = await this.userRepo.findOne({
      where: { username },
      select: [
        'id',
        'firstName',
        'lastName',
        'username',
        'profile_photo',
        'isBanned',
      ],
    });
    if (!user || user.isBanned || user.id === requesterId) return { match: null };
    if (
      user.id === page.ownerId ||
      page.members.some((m) => m.userId === user.id)
    ) {
      return { match: null };
    }

    const pending = await this.inviteRepo.findOne({
      where: {
        pageId,
        invitedUserId: user.id,
        status: 'pending',
        expiresAt: MoreThan(new Date()),
      },
    });
    if (pending) return { match: null };

    return {
      match: {
        name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
        username: user.username,
        avatar: user.profile_photo ?? null,
      },
    };
  }

  /** Roles and what each can do - handy for the "manage access" screen */
  getRoles() {
    return {
      contentAccessVersion: CONTENT_ACCESS_VERSION,
      assignable: ASSIGNABLE_ROLES,
      contentGrants: CONTENT_GRANTS,
      roles: Object.fromEntries(
        (Object.keys(ROLE_PERMISSIONS) as PageRole[]).map((r) => [
          r,
          {
            label: ROLE_LABELS[r],
            permissions: ROLE_PERMISSIONS[r],
            contentGrants:
              r === 'owner' || r === 'admin' ? [...CONTENT_GRANTS] : [],
            optionalGrants:
              r === 'editor'
                ? ['comment_as_page']
                : r === 'content_manager'
                  ? [...CONTENT_GRANTS]
                  : [],
          },
        ]),
      ),
      allPermissions: PAGE_PERMISSIONS,
      rules: [
        'Only the owner can invite, change, or remove a Page admin',
        'An owner or Page admin can invite, change, or remove a Hiring manager (editor) or a Content manager',
        'Content grants are stored on the invitation and apply only when it is accepted',
        'profile changes the description and logo only. text, photos, and videos are separate publish grants',
        'comment_as_page is independent and does not grant publishing, inbox, or moderation',
        'The owner cannot be removed, demoted or leave; delete the page instead',
        'Nobody joins without accepting an invitation',
        'Drafts stay on the device. There is no draft permission and no draft endpoint',
      ],
    };
  }

  // ────────────────────────────────────────────────
  // PAGE CRUD
  // ────────────────────────────────────────────────

  private assertUsernameFormat(username: string) {
    if (
      !username ||
      username.length > USERNAME_MAX ||
      !USERNAME_PATTERN.test(username)
    ) {
      throw new BadRequestException(USERNAME_FORMAT_MESSAGE);
    }
  }

  private async usernameIsTaken(username: string, exceptPageId?: number) {
    const qb = this.pageRepo
      .createQueryBuilder('page')
      .where('LOWER(page.username) = :username', { username });
    if (exceptPageId) qb.andWhere('page.id != :id', { id: exceptPageId });
    return qb.getExists();
  }

  /** GET /pages/username-availability. Does not assign a replacement. */
  async usernameAvailability(raw: string) {
    const username = String(raw ?? '').trim().toLowerCase();
    this.assertUsernameFormat(username);
    return {
      username,
      available: !(await this.usernameIsTaken(username)),
    };
  }

  /**
   * `cityId` wins when both are sent: the stored `city` becomes that city's name.
   * A city-name string still works on its own. Sending only the name clears
   * `cityId`, so the stored name and id cannot disagree.
   */
  private async applyCity(
    target: Record<string, any>,
    data: any,
    existing?: Page,
  ) {
    if (data.cityId !== undefined) {
      if (data.cityId === null || data.cityId === '') {
        target.cityId = null;
        if (data.city === undefined) target.city = existing?.city ?? null;
        return;
      }
      const city = await this.cityRepo.findOne({
        where: { id: Number(data.cityId) },
      });
      if (!city) throw new BadRequestException('City not found');
      target.cityId = city.id;
      target.city = city.name;
      return;
    }
    if (data.city !== undefined) {
      target.city = blankToNull(data.city);
      target.cityId = null;
    }
  }

  async createPage(data: any, userId: number) {
    const username = String(data.username ?? '').trim().toLowerCase();
    if (!username) {
      throw new BadRequestException(
        'Username is required. Send a unique page username; it is not generated from the business name.',
      );
    }
    this.assertUsernameFormat(username);
    if (await this.usernameIsTaken(username)) throw usernameTakenException();

    const payload: Record<string, any> = {
      page_name: data.page_name,
      username,
      ownerId: userId,
      is_verified: false,
      verification_status: 'none',
      members: [{ userId, role: 'owner' }],
    };
    for (const field of CREATE_PAGE_FIELDS) {
      if (field === 'page_name' || data[field] === undefined) continue;
      payload[field] = blankToNull(data[field]);
    }
    await this.applyCity(payload, data);

    let saved: Page;
    try {
      saved = (await this.pageRepo.save(
        this.pageRepo.create(payload),
      )) as unknown as Page;
    } catch (err) {
      if (isDuplicateKey(err)) throw usernameTakenException();
      throw err;
    }

    const created = await this.requirePage(saved.id);
    return {
      message: 'Page created successfully',
      data: toPageView(created, 'owner'),
    };
  }

  async getPages(query: any, userId: number) {
    const search = query.search ? String(query.search).trim() : '';
    const mine = ['true', '1', true].includes(query.mine);
    const verifiedOnly = ['true', '1', true].includes(query.verified);
    const currentPage = Math.max(1, Number(query.page) || 1);
    const take = Math.min(50, Math.max(1, Number(query.limit) || 20));

    const qb = this.pageRepo.createQueryBuilder('page');

    if (search) {
      qb.andWhere(
        '(page.page_name LIKE :search OR page.username LIKE :search)',
        { search: `%${search}%` },
      );
    }
    if (verifiedOnly) qb.andWhere('page.is_verified = true');
    if (mine) {
      qb.andWhere(
        '(page.ownerId = :userId OR EXISTS (SELECT 1 FROM page_members pm WHERE pm.pageId = page.id AND pm.userId = :userId))',
        { userId },
      );
    }

    qb.orderBy('page.createdAt', 'DESC')
      .skip((currentPage - 1) * take)
      .take(take);

    const [pages, total] = await qb.getManyAndCount();

    // the viewer's role on each page of this result
    const memberships = pages.length
      ? await this.memberRepo
          .createQueryBuilder('m')
          .where('m.userId = :userId', { userId })
          .andWhere('m.pageId IN (:...ids)', { ids: pages.map((p) => p.id) })
          .getMany()
      : [];
    const memberByPage = new Map(memberships.map((m) => [m.pageId, m]));

    const followed = await this.followService.followedSet(
      userId,
      'page',
      pages.map((p) => p.id),
    );

    return {
      data: pages.map((p) => {
        const member = memberByPage.get(p.id);
        const role: PageRole | null =
          p.ownerId === userId ? 'owner' : (member?.role ?? null);
        return {
          ...toPageView(p, role, role === 'owner' ? null : member?.grants),
          isFollowing: followed.has(p.id),
        };
      }),
      total,
      totalPages: Math.ceil(total / take),
      currentPage,
    };
  }

  async getPageById(id: number, userId: number) {
    const page = await this.requirePage(id);
    const role = this.roleOf(page, userId);
    return {
      ...toPageView(page, role, this.storedGrants(page, userId)),
      isFollowing: await this.followService.isFollowing(userId, 'page', id),
      ...(await countContent(this.postRepo, { pageId: id })),
    };
  }

  async updatePage(id: number, data: any, userId: number) {
    const page = await this.requirePage(id);
    const role = this.roleOf(page, userId);
    const fullEdit = roleHasPermission(role, 'page.edit');
    const profileOnly =
      !fullEdit &&
      hasContentGrant(role, this.storedGrants(page, userId), 'profile');
    if (!fullEdit && !profileOnly) {
      throw new ForbiddenException('Your role on this page cannot edit this page');
    }

    if (!fullEdit) {
      const extra = Object.keys(data).filter(
        (field) =>
          !(PROFILE_GRANT_FIELDS as readonly string[]).includes(field),
      );
      if (extra.length) {
        throw new ForbiddenException(
          'This permission can change the description and logo only',
        );
      }
    }

    const patch: Record<string, any> = {};
    const editable = fullEdit ? EDIT_PAGE_FIELDS : PROFILE_GRANT_FIELDS;
    for (const field of editable) {
      if (data[field] === undefined) continue;
      if (field === 'page_name') {
        patch.page_name = data.page_name;
        continue;
      }
      if ((CLEARABLE_TEXT_FIELDS as readonly string[]).includes(field)) {
        patch[field] = blankToNull(data[field]);
        continue;
      }
      if (field === 'certifications' && Array.isArray(data.certifications)) {
        patch.certifications = data.certifications.length
          ? data.certifications
          : null;
        continue;
      }
      if (field === 'founded_year' || field === 'number_of_employees') {
        patch[field] = data[field];
      }
    }
    if (fullEdit) await this.applyCity(patch, data, page);

    if (fullEdit && data.username !== undefined) {
      const username = String(data.username).trim().toLowerCase();
      if (!username) {
        throw new BadRequestException('Page username cannot be cleared.');
      }
      this.assertUsernameFormat(username);
      if (username !== (page.username ?? '').toLowerCase()) {
        if (await this.usernameIsTaken(username, id)) {
          throw usernameTakenException();
        }
        patch.username = username;
      }
    }

    if (!Object.keys(patch).length) {
      throw new BadRequestException('Nothing to update');
    }

    try {
      await this.pageRepo.update(id, patch);
    } catch (err) {
      if (isDuplicateKey(err)) throw usernameTakenException();
      throw err;
    }

    return {
      message: 'Page updated successfully',
      data: await this.getPageById(id, userId),
    };
  }

  /**
   * Owner only. The page's jobs are kept but detached and deactivated (they
   * must not keep running under a page that no longer exists); invitations,
   * verification requests/documents and page ratings are removed with it.
   */
  async deletePage(id: number, userId: number) {
    await this.requirePermission(id, userId, 'page.delete', 'delete this page');

    await this.verificationService.deleteFilesForPage(id);

    await this.pageRepo.manager.transaction(async (manager) => {
      await manager.update(Job, { pageId: id }, {
        isActive: false,
        status: 'closed',
        pageId: null,
      } as any);
      await manager.delete(Page, id);
    });

    return { message: 'Page deleted successfully' };
  }

  // ────────────────────────────────────────────────
  // MEMBERS
  // ────────────────────────────────────────────────

  async listMembers(pageId: number, requesterId: number) {
    const { page } = await this.requirePermission(
      pageId,
      requesterId,
      'members.view',
      'see the members',
    );

    const members = await this.memberRepo.find({
      where: { pageId },
      order: { createdAt: 'ASC' },
    });
    const userIds = [
      ...new Set([page.ownerId, ...members.map((m) => m.userId)]),
    ];
    const users = await this.userRepo.find({
      where: userIds.map((id) => ({ id })),
      select: ['id', 'firstName', 'lastName', 'username', 'profile_photo'],
    });
    const userById = new Map(users.map((u) => [u.id, u]));

    const rows = members.map((m) => ({
      userId: m.userId,
      role: m.role,
      grants: m.grants,
      joinedAt: m.createdAt,
    }));
    // older pages may lack the owner's member row
    if (!rows.some((r) => r.userId === page.ownerId)) {
      rows.unshift({
        userId: page.ownerId,
        role: 'owner' as PageRole,
        grants: null,
        joinedAt: page.createdAt,
      });
    }

    return rows
      .map((r) => {
        const u = userById.get(r.userId);
        const stored = r.userId === page.ownerId ? null : r.grants;
        return {
          userId: r.userId,
          role: r.role,
          roleLabel: ROLE_LABELS[r.role],
          grants: effectiveContentGrants(r.role, stored),
          joinedAt: r.joinedAt,
          isOwner: r.userId === page.ownerId,
          name: `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim(),
          username: u?.username ?? null,
          profile_photo: u?.profile_photo ?? null,
        };
      })
      .sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
  }

  /** Owner changes any assignable role. Page admin changes hiring and content managers only. */
  async changeMemberRole(
    pageId: number,
    targetUserId: number,
    newRole: AssignableRole,
    grantsInput: unknown,
    requesterId: number,
  ) {
    if (!(ASSIGNABLE_ROLES as readonly string[]).includes(newRole)) {
      throw new BadRequestException(
        'Role must be admin, editor, or content_manager',
      );
    }
    const { page, role } = await this.requirePermission(
      pageId,
      requesterId,
      'members.change_role',
      'change roles',
    );
    this.assertCanAssign(role, newRole);

    if (targetUserId === page.ownerId) {
      throw new BadRequestException('The owner role cannot be changed');
    }
    const target = page.members.find((m) => m.userId === targetUserId);
    if (!target) throw new NotFoundException('Member not found');
    if (
      target.role === 'admin' ||
      target.role === 'editor' ||
      target.role === 'content_manager'
    ) {
      this.assertCanAssign(role, target.role);
    }
    if (target.role === newRole && grantsInput === undefined) {
      throw new BadRequestException(`User is already ${ROLE_LABELS[newRole]}`);
    }

    const grants = this.grantsForRole(
      newRole,
      grantsInput,
      grantsInput !== undefined,
    );

    await this.memberRepo.update(target.id, { role: newRole, grants });

    return {
      message: 'Member role updated successfully',
      data: {
        pageId,
        userId: targetUserId,
        role: newRole,
        roleLabel: ROLE_LABELS[newRole],
        grants: effectiveContentGrants(newRole, grants),
      },
    };
  }

  /** Grants to store for a role. Content manager must choose at least one. */
  grantsForRole(
    role: AssignableRole,
    input: unknown,
    provided: boolean,
  ): ContentGrant[] | null {
    if (role === 'admin') return null;
    const grants = normalizeGrants(input);
    if (role === 'editor') {
      if (grants.some((g) => g !== 'comment_as_page')) {
        throw new BadRequestException(
          'A Hiring manager can only be given comment_as_page',
        );
      }
      return grants.length ? grants : null;
    }
    if (!provided || !grants.length) {
      throw new BadRequestException(
        'Choose at least one content permission for a Content manager',
      );
    }
    return grants;
  }

  assertCanAssign(actor: PageRole, target: AssignableRole) {
    if (!canAssignRole(actor, target)) {
      throw new ForbiddenException(
        actor === 'admin'
          ? 'A Page admin can manage Hiring managers and Content managers only'
          : 'Your role on this page cannot manage that role',
      );
    }
  }

  /** Owner removes anybody (not themself); an admin removes editors only */
  async removeMember(
    pageId: number,
    targetUserId: number,
    requesterId: number,
  ) {
    if (targetUserId === requesterId) {
      return this.leavePage(pageId, requesterId);
    }

    const { page, role } = await this.requirePermission(
      pageId,
      requesterId,
      'members.remove',
      'remove members',
    );

    if (targetUserId === page.ownerId) {
      throw new BadRequestException('The owner cannot be removed');
    }
    const target = page.members.find((m) => m.userId === targetUserId);
    if (!target) throw new NotFoundException('Member not found');

    if (
      target.role === 'admin' ||
      target.role === 'editor' ||
      target.role === 'content_manager'
    ) {
      this.assertCanAssign(role, target.role);
    }

    await this.memberRepo.delete(target.id);
    return { message: 'Member removed successfully' };
  }

  async leavePage(pageId: number, userId: number) {
    const page = await this.requirePage(pageId);
    if (page.ownerId === userId) {
      throw new BadRequestException(
        'The owner cannot leave the page. Transfer ownership first',
      );
    }
    const me = page.members.find((m) => m.userId === userId);
    if (!me) throw new BadRequestException('You are not a member of this page');

    await this.memberRepo.delete(me.id);
    return { message: 'You left the page' };
  }

  /** Pages this user still owns. Account deletion is blocked until this is empty. */
  listOwnedPages(userId: number) {
    return this.pageRepo.find({
      where: { ownerId: userId },
      select: ['id', 'page_name', 'username'],
      order: { id: 'ASC' },
    });
  }

  /**
   * Move ownership to someone who is already a member.
   * The previous owner stays on the page as a Page admin.
   */
  async transferOwnership(pageId: number, ownerId: number, newOwnerId: number) {
    if (newOwnerId === ownerId) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [{ field: 'userId', message: 'Choose a different member' }],
      });
    }
    const page = await this.requirePage(pageId);
    if (page.ownerId !== ownerId) {
      throw new ForbiddenException('Only the owner can transfer this page');
    }
    const next = (page.members || []).find((m) => m.userId === newOwnerId);
    if (!next || next.role === 'owner') {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [
          {
            field: 'userId',
            message: 'The new owner must already be a member of this page',
          },
        ],
      });
    }
    const current = (page.members || []).find((m) => m.userId === ownerId);
    await this.pageRepo.manager.transaction(async (em) => {
      await em.update(Page, pageId, { ownerId: newOwnerId });
      await em.update(PageMember, next.id, { role: 'owner', grants: null });
      if (current) {
        await em.update(PageMember, current.id, { role: 'admin', grants: null });
      } else {
        await em.save(
          em.create(PageMember, {
            pageId,
            userId: ownerId,
            role: 'admin',
            grants: null,
          }),
        );
      }
    });
    return {
      message: 'Ownership transferred',
      pageId,
      ownerId: newOwnerId,
      previousOwnerRole: 'admin',
    };
  }
}
