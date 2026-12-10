/**
 * Page roles and what each role may do. Controllers ask
 * `roleHasPermission(role, permission)` for role access, and
 * `hasContentGrant(role, grants, grant)` for content.
 *
 * Content grants are stored on the invitation and copied onto the member
 * only when that invitation is accepted. Owner and Page admin already have
 * every content grant. Hiring manager (`editor`) and Content manager only
 * have the grants stored for them.
 *
 * Extra rules enforced in the page services:
 * - only the owner can invite, change, or remove a Page admin
 * - an owner or Page admin can invite, change, or remove a Hiring manager
 *   (`editor`) or a Content manager
 * - the owner can never be removed, demoted, or leave
 */
export const PAGE_ROLES = [
  'owner',
  'admin',
  'editor',
  'content_manager',
] as const;
export type PageRole = (typeof PAGE_ROLES)[number];

/** Roles that can be handed out. The owner role is not transferable. */
export const ASSIGNABLE_ROLES = ['admin', 'editor', 'content_manager'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ROLE_LABELS: Record<PageRole, string> = {
  owner: 'Owner',
  admin: 'Page admin',
  editor: 'Hiring manager',
  content_manager: 'Content manager',
};

/**
 * Publishing and profile limits. `comment_as_page` is independent: it does
 * not include publishing, inbox, or moderation.
 * `profile` is the description and logo only.
 */
export const CONTENT_GRANTS = [
  'profile',
  'text',
  'photos',
  'videos',
  'comment_as_page',
] as const;
export type ContentGrant = (typeof CONTENT_GRANTS)[number];

/** Returned once grant checks are enforced, so the app can enable Send and content tools. */
export const CONTENT_ACCESS_VERSION = 2;

export const PAGE_PERMISSIONS = [
  'page.edit',
  'page.delete',
  'members.view',
  'members.invite',
  'members.remove',
  'members.change_role',
  'jobs.manage',
  'applications.manage',
  'ratings.give',
  'posts.manage',
  'analytics.view',
  'verification.submit',
  'verification.view',
] as const;
export type PagePermission = (typeof PAGE_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<PageRole, readonly PagePermission[]> = {
  owner: PAGE_PERMISSIONS,
  admin: [
    'page.edit',
    'members.view',
    'members.invite',
    'members.remove',
    'members.change_role',
    'jobs.manage',
    'applications.manage',
    'ratings.give',
    'posts.manage',
    'analytics.view',
    'verification.submit',
    'verification.view',
  ],
  editor: [
    'members.view',
    'jobs.manage',
    'applications.manage',
    'ratings.give',
  ],
  content_manager: ['members.view'],
};

export function roleHasPermission(
  role: string | null | undefined,
  permission: PagePermission,
): boolean {
  return (
    !!role && (ROLE_PERMISSIONS[role as PageRole] ?? []).includes(permission)
  );
}

export function rolesWith(permission: PagePermission): PageRole[] {
  return PAGE_ROLES.filter((r) => ROLE_PERMISSIONS[r].includes(permission));
}

export function normalizeGrants(input: unknown): ContentGrant[] {
  if (!Array.isArray(input)) return [];
  const wanted = new Set(
    input.filter((g): g is ContentGrant =>
      (CONTENT_GRANTS as readonly string[]).includes(g),
    ),
  );
  return CONTENT_GRANTS.filter((g) => wanted.has(g));
}

/** Grants that actually apply. Role defaults are not stored. */
export function effectiveContentGrants(
  role: string | null | undefined,
  stored: ContentGrant[] | null | undefined,
): ContentGrant[] {
  if (role === 'owner' || role === 'admin') return [...CONTENT_GRANTS];
  const grants = normalizeGrants(stored);
  if (role === 'content_manager') return grants;
  if (role === 'editor') return grants.filter((g) => g === 'comment_as_page');
  return [];
}

export function hasContentGrant(
  role: string | null | undefined,
  stored: ContentGrant[] | null | undefined,
  grant: ContentGrant,
): boolean {
  return effectiveContentGrants(role, stored).includes(grant);
}

export function effectivePermissions(
  role: PageRole,
  stored: ContentGrant[] | null | undefined,
): string[] {
  const base = PAGE_PERMISSIONS.filter((p) => roleHasPermission(role, p));
  const content = effectiveContentGrants(role, stored).map(
    (g) => `content.${g}`,
  );
  return [...base, ...content];
}

/** Owner assigns any role. Page admin assigns Hiring manager and Content manager only. */
export function canAssignRole(
  actor: PageRole | null | undefined,
  target: AssignableRole,
): boolean {
  if (actor === 'owner') return true;
  if (actor === 'admin') return target === 'editor' || target === 'content_manager';
  return false;
}
