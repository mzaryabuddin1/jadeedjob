"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLEARABLE_TEXT_FIELDS = exports.EDIT_PAGE_FIELDS = exports.CREATE_PAGE_FIELDS = exports.PROFILE_GRANT_FIELDS = void 0;
exports.toPageView = toPageView;
const share_url_1 = require("../common/share-url");
const page_permissions_1 = require("./page-permissions");
const PUBLIC_FIELDS = [
    'id',
    'page_name',
    'username',
    'page_logo',
    'website_url',
    'official_email',
    'official_phone',
    'industry_type',
    'page_description',
    'founded_year',
    'country',
    'state',
    'city',
    'cityId',
    'postal_code',
    'address_line1',
    'address_line2',
    'google_maps_link',
    'linkedin_page_url',
    'facebook_page_url',
    'instagram_page_url',
    'twitter_page_url',
    'youtube_channel_url',
    'number_of_employees',
    'certifications',
    'page_rating',
    'page_rating_count',
    'followersCount',
    'is_verified',
    'verified_at',
    'createdAt',
];
const PRIVATE_FIELDS = ['ownerId', 'verification_status'];
function toPageView(page, role, storedGrants = null) {
    const view = {};
    for (const f of PUBLIC_FIELDS)
        view[f] = page[f];
    view.shareUrl = (0, share_url_1.pageShareUrl)(page.id);
    if ((0, page_permissions_1.roleHasPermission)(role, 'page.edit')) {
        for (const f of PRIVATE_FIELDS)
            view[f] = page[f];
    }
    view.myRole = role;
    view.roleLabel = role ? page_permissions_1.ROLE_LABELS[role] : null;
    view.association = role ?? 'public';
    view.permissions = role ? (0, page_permissions_1.effectivePermissions)(role, storedGrants) : [];
    view.contentGrants = role ? (0, page_permissions_1.effectiveContentGrants)(role, storedGrants) : [];
    if (role)
        view.contentAccessVersion = page_permissions_1.CONTENT_ACCESS_VERSION;
    return view;
}
exports.PROFILE_GRANT_FIELDS = ['page_description', 'page_logo'];
exports.CREATE_PAGE_FIELDS = [
    'page_name',
    'page_logo',
    'industry_type',
    'city',
    'page_description',
    'official_phone',
    'official_email',
    'website_url',
    'address_line1',
    'state',
    'country',
    'google_maps_link',
];
exports.EDIT_PAGE_FIELDS = [
    ...exports.CREATE_PAGE_FIELDS,
    'founded_year',
    'number_of_employees',
    'certifications',
    'address_line2',
    'postal_code',
    'linkedin_page_url',
    'facebook_page_url',
    'instagram_page_url',
    'twitter_page_url',
    'youtube_channel_url',
];
exports.CLEARABLE_TEXT_FIELDS = [
    'page_logo',
    'industry_type',
    'city',
    'page_description',
    'official_phone',
    'official_email',
    'website_url',
    'address_line1',
    'state',
    'country',
    'google_maps_link',
    'address_line2',
    'postal_code',
    'linkedin_page_url',
    'facebook_page_url',
    'instagram_page_url',
    'twitter_page_url',
    'youtube_channel_url',
];
//# sourceMappingURL=page-view.js.map