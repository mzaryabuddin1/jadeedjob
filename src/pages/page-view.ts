import { pageShareUrl } from 'src/common/share-url';
import { Page } from './entities/page.entity';
import {
  CONTENT_ACCESS_VERSION,
  ContentGrant,
  PageRole,
  ROLE_LABELS,
  effectiveContentGrants,
  effectivePermissions,
  roleHasPermission,
} from './page-permissions';

/** Safe for everybody who can open the page. No tax IDs, documents, or reviewer notes. */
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
] as const;

/** Workflow status for people who can edit. Not legal documents or tax identifiers. */
const PRIVATE_FIELDS = ['ownerId', 'verification_status'] as const;

/**
 * What a viewer gets to see of a page:
 * - everybody: public profile (+ the verified tick)
 * - owner / admin: also verification_status
 * Tax IDs, representative details, and verification documents are never here.
 * Also tells the viewer their own role and permissions.
 */
export function toPageView(
  page: Page,
  role: PageRole | null,
  storedGrants: ContentGrant[] | null = null,
) {
  const view: Record<string, any> = {};
  for (const f of PUBLIC_FIELDS) view[f] = (page as any)[f];
  view.shareUrl = pageShareUrl(page.id);

  if (roleHasPermission(role, 'page.edit')) {
    for (const f of PRIVATE_FIELDS) view[f] = (page as any)[f];
  }

  view.myRole = role;
  view.roleLabel = role ? ROLE_LABELS[role] : null;
  view.association = role ?? 'public'; // kept for older app builds
  view.permissions = role ? effectivePermissions(role, storedGrants) : [];
  view.contentGrants = role ? effectiveContentGrants(role, storedGrants) : [];
  // Present only for someone who manages the page, and only once enforcement is live.
  if (role) view.contentAccessVersion = CONTENT_ACCESS_VERSION;
  return view;
}

/** Description and logo. A profile grant cannot change the rest of the page. */
export const PROFILE_GRANT_FIELDS = ['page_description', 'page_logo'] as const;

/** Fields accepted on POST /pages. Username is required and handled separately. */
export const CREATE_PAGE_FIELDS = [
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
] as const;

/** Extra fields that can be set on PATCH /pages/:id, plus every create field. */
export const EDIT_PAGE_FIELDS = [
  ...CREATE_PAGE_FIELDS,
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
] as const;

/** Optional text the client may clear by sending an empty string. */
export const CLEARABLE_TEXT_FIELDS = [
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
] as const;
