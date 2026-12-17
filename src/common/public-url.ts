/**
 * Public files are served from /uploads on the live API.
 * Phones cannot open http://localhost, so that host is never returned unless
 * local development explicitly opts in with ALLOW_LOCAL_UPLOAD_URLS=true.
 * Verification documents live in private-uploads and are not rewritten.
 */
export const PUBLIC_API_ORIGIN = 'https://api.jobsloot.com';

function isLocalHost(hostname: string) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0'
  );
}

export function publicOrigin(): string {
  const raw = (process.env.PUBLIC_BASE_URL || process.env.APP_URL || '')
    .trim()
    .replace(/\/$/, '');
  if (!raw) return PUBLIC_API_ORIGIN;
  try {
    const host = new URL(raw).hostname;
    if (isLocalHost(host) && process.env.ALLOW_LOCAL_UPLOAD_URLS !== 'true') {
      return PUBLIC_API_ORIGIN;
    }
  } catch {
    return PUBLIC_API_ORIGIN;
  }
  return raw;
}

/** Point a public /uploads link at the live API. Leave every other string alone. */
export function publicUploadUrl(value: string): string {
  if (!value || value.includes('private-uploads')) return value;
  const origin = publicOrigin();
  if (value.startsWith('/uploads/')) return origin + value;
  if (!/^https?:\/\//i.test(value)) return value;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }
  if (!url.pathname.startsWith('/uploads/')) return value;
  if (url.origin === origin) return value;
  if (!isLocalHost(url.hostname)) return value;
  return origin + url.pathname + url.search;
}

function isOpaque(value: object): boolean {
  if (value instanceof Date || Buffer.isBuffer(value)) return true;
  const anyValue = value as { pipe?: unknown; getStream?: unknown };
  return (
    typeof anyValue.pipe === 'function' ||
    typeof anyValue.getStream === 'function'
  );
}

/** Rewrite localhost /uploads links anywhere in a JSON response. */
export function rewritePublicUploads<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value === 'string') return publicUploadUrl(value) as T;
  if (!value || typeof value !== 'object') return value;
  if (isOpaque(value)) return value;
  if (seen.has(value)) return value;
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => rewritePublicUploads(item, seen)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = rewritePublicUploads(item, seen);
  }
  return out as T;
}
