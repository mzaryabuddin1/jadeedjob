import { Page } from './entities/page.entity';
import { PagePermission, PageRole } from './page-permissions';
export declare function toPageView(page: Page, role: PageRole | null): Record<string, any>;
export declare function permissionsOf(role: PageRole): PagePermission[];
export declare const CREATE_PAGE_FIELDS: readonly ["page_name", "page_logo", "industry_type", "city", "page_description", "official_phone", "official_email", "website_url", "address_line1", "state", "country", "google_maps_link"];
export declare const EDIT_PAGE_FIELDS: readonly ["page_name", "page_logo", "industry_type", "city", "page_description", "official_phone", "official_email", "website_url", "address_line1", "state", "country", "google_maps_link", "founded_year", "number_of_employees", "certifications", "address_line2", "postal_code", "linkedin_page_url", "facebook_page_url", "instagram_page_url", "twitter_page_url", "youtube_channel_url"];
export declare const CLEARABLE_TEXT_FIELDS: readonly ["page_logo", "industry_type", "city", "page_description", "official_phone", "official_email", "website_url", "address_line1", "state", "country", "google_maps_link", "address_line2", "postal_code", "linkedin_page_url", "facebook_page_url", "instagram_page_url", "twitter_page_url", "youtube_channel_url"];
