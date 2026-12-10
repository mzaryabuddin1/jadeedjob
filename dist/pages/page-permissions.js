"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_PERMISSIONS = exports.PAGE_PERMISSIONS = exports.CONTENT_ACCESS_VERSION = exports.CONTENT_GRANTS = exports.ROLE_LABELS = exports.ASSIGNABLE_ROLES = exports.PAGE_ROLES = void 0;
exports.roleHasPermission = roleHasPermission;
exports.rolesWith = rolesWith;
exports.normalizeGrants = normalizeGrants;
exports.effectiveContentGrants = effectiveContentGrants;
exports.hasContentGrant = hasContentGrant;
exports.effectivePermissions = effectivePermissions;
exports.canAssignRole = canAssignRole;
exports.PAGE_ROLES = [
    'owner',
    'admin',
    'editor',
    'content_manager',
];
exports.ASSIGNABLE_ROLES = ['admin', 'editor', 'content_manager'];
exports.ROLE_LABELS = {
    owner: 'Owner',
    admin: 'Page admin',
    editor: 'Hiring manager',
    content_manager: 'Content manager',
};
exports.CONTENT_GRANTS = [
    'profile',
    'text',
    'photos',
    'videos',
    'comment_as_page',
];
exports.CONTENT_ACCESS_VERSION = 2;
exports.PAGE_PERMISSIONS = [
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
];
exports.ROLE_PERMISSIONS = {
    owner: exports.PAGE_PERMISSIONS,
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
function roleHasPermission(role, permission) {
    return (!!role && (exports.ROLE_PERMISSIONS[role] ?? []).includes(permission));
}
function rolesWith(permission) {
    return exports.PAGE_ROLES.filter((r) => exports.ROLE_PERMISSIONS[r].includes(permission));
}
function normalizeGrants(input) {
    if (!Array.isArray(input))
        return [];
    const wanted = new Set(input.filter((g) => exports.CONTENT_GRANTS.includes(g)));
    return exports.CONTENT_GRANTS.filter((g) => wanted.has(g));
}
function effectiveContentGrants(role, stored) {
    if (role === 'owner' || role === 'admin')
        return [...exports.CONTENT_GRANTS];
    const grants = normalizeGrants(stored);
    if (role === 'content_manager')
        return grants;
    if (role === 'editor')
        return grants.filter((g) => g === 'comment_as_page');
    return [];
}
function hasContentGrant(role, stored, grant) {
    return effectiveContentGrants(role, stored).includes(grant);
}
function effectivePermissions(role, stored) {
    const base = exports.PAGE_PERMISSIONS.filter((p) => roleHasPermission(role, p));
    const content = effectiveContentGrants(role, stored).map((g) => `content.${g}`);
    return [...base, ...content];
}
function canAssignRole(actor, target) {
    if (actor === 'owner')
        return true;
    if (actor === 'admin')
        return target === 'editor' || target === 'content_manager';
    return false;
}
//# sourceMappingURL=page-permissions.js.map