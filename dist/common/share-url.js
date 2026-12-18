"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACCOUNT_RECOVERY_MS = exports.ACCOUNT_RECOVERY_DAYS = exports.pageShareUrl = exports.userShareUrl = exports.SHARE_ORIGIN = void 0;
exports.SHARE_ORIGIN = 'https://jobsloot.com';
const userShareUrl = (id) => `${exports.SHARE_ORIGIN}/users/${id}`;
exports.userShareUrl = userShareUrl;
const pageShareUrl = (id) => `${exports.SHARE_ORIGIN}/pages/${id}`;
exports.pageShareUrl = pageShareUrl;
exports.ACCOUNT_RECOVERY_DAYS = 30;
exports.ACCOUNT_RECOVERY_MS = exports.ACCOUNT_RECOVERY_DAYS * 24 * 60 * 60 * 1000;
//# sourceMappingURL=share-url.js.map