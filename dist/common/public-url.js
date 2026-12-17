"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PUBLIC_API_ORIGIN = void 0;
exports.publicOrigin = publicOrigin;
exports.publicUploadUrl = publicUploadUrl;
exports.rewritePublicUploads = rewritePublicUploads;
exports.PUBLIC_API_ORIGIN = 'https://api.jobsloot.com';
function isLocalHost(hostname) {
    return (hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '0.0.0.0');
}
function publicOrigin() {
    const raw = (process.env.PUBLIC_BASE_URL || process.env.APP_URL || '')
        .trim()
        .replace(/\/$/, '');
    if (!raw)
        return exports.PUBLIC_API_ORIGIN;
    try {
        const host = new URL(raw).hostname;
        if (isLocalHost(host) && process.env.ALLOW_LOCAL_UPLOAD_URLS !== 'true') {
            return exports.PUBLIC_API_ORIGIN;
        }
    }
    catch {
        return exports.PUBLIC_API_ORIGIN;
    }
    return raw;
}
function publicUploadUrl(value) {
    if (!value || value.includes('private-uploads'))
        return value;
    const origin = publicOrigin();
    if (value.startsWith('/uploads/'))
        return origin + value;
    if (!/^https?:\/\//i.test(value))
        return value;
    let url;
    try {
        url = new URL(value);
    }
    catch {
        return value;
    }
    if (!url.pathname.startsWith('/uploads/'))
        return value;
    if (url.origin === origin)
        return value;
    if (!isLocalHost(url.hostname))
        return value;
    return origin + url.pathname + url.search;
}
function isOpaque(value) {
    if (value instanceof Date || Buffer.isBuffer(value))
        return true;
    const anyValue = value;
    return (typeof anyValue.pipe === 'function' ||
        typeof anyValue.getStream === 'function');
}
function rewritePublicUploads(value, seen = new WeakSet()) {
    if (typeof value === 'string')
        return publicUploadUrl(value);
    if (!value || typeof value !== 'object')
        return value;
    if (isOpaque(value))
        return value;
    if (seen.has(value))
        return value;
    seen.add(value);
    if (Array.isArray(value)) {
        return value.map((item) => rewritePublicUploads(item, seen));
    }
    const out = {};
    for (const [key, item] of Object.entries(value)) {
        out[key] = rewritePublicUploads(item, seen);
    }
    return out;
}
//# sourceMappingURL=public-url.js.map