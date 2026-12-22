interface BucketEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, BucketEntry>();

export async function hashClientIp(req: Request): Promise<string> {
  const forwarded = req.headers.get('x-forwarded-for');
  const rawIp =
    req.headers.get('cf-connecting-ip') ??
    (forwarded ? forwarded.split(',')[0]?.trim() : null) ??
    'unknown';
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawIp),
  );
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 12; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Lightweight per-isolate sliding-window rate limiter.
 * Raw IPs are hashed before storage and never persisted.
 */
export function checkRateLimit(
  key: string,
  limit = 40,
  windowMs = 60_000,
): boolean {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    if (buckets.size > 5000) {
      buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}
