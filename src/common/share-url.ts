/** Permanent public links. The website (or a universal link) opens the app; the API preview is the fallback. */
export const SHARE_ORIGIN = 'https://jobsloot.com';

export const userShareUrl = (id: number) => `${SHARE_ORIGIN}/users/${id}`;
export const pageShareUrl = (id: number) => `${SHARE_ORIGIN}/pages/${id}`;

export const ACCOUNT_RECOVERY_DAYS = 30;
export const ACCOUNT_RECOVERY_MS = ACCOUNT_RECOVERY_DAYS * 24 * 60 * 60 * 1000;
