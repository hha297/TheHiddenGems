/**
 * Lightweight fixed-window rate limiter for Next.js route handlers.
 *
 * In-memory only — suitable for single-instance / MVP abuse dampening.
 * For multi-instance production, replace the store with Redis / Upstash.
 */

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
};

type Bucket = {
  count: number;
  resetAt: number;
};

const globalStore = globalThis as typeof globalThis & {
  __hgRateLimitStore?: Map<string, Bucket>;
};

function store(): Map<string, Bucket> {
  if (!globalStore.__hgRateLimitStore) {
    globalStore.__hgRateLimitStore = new Map();
  }
  return globalStore.__hgRateLimitStore;
}

export type RateLimitOptions = {
  /** Unique key, e.g. `cloudinary-sign:userId` or `sign-up:ip`. */
  key: string;
  /** Max requests in the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Optional clock for tests. */
  now?: number;
};

export function checkRateLimit(options: RateLimitOptions): RateLimitResult {
  const now = options.now ?? Date.now();
  const buckets = store();
  const existing = buckets.get(options.key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + options.windowMs;
    buckets.set(options.key, { count: 1, resetAt });
    return {
      ok: true,
      remaining: Math.max(0, options.limit - 1),
      resetAt,
      limit: options.limit,
    };
  }

  if (existing.count >= options.limit) {
    return {
      ok: false,
      remaining: 0,
      resetAt: existing.resetAt,
      limit: options.limit,
    };
  }

  existing.count += 1;
  buckets.set(options.key, existing);
  return {
    ok: true,
    remaining: Math.max(0, options.limit - existing.count),
    resetAt: existing.resetAt,
    limit: options.limit,
  };
}

/** Best-effort client IP for rate-limit keys (proxies may vary). */
export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
}

/** Test helper — clears in-memory buckets. */
export function resetRateLimitStoreForTests(): void {
  store().clear();
}
