interface RateBucket {
  count: number;
  resetAt: number;
}

interface RateLimitStore {
  buckets: Map<string, RateBucket>;
  lastCleanup: number;
}

const MAX_BUCKETS = 10_000;
const CLEANUP_INTERVAL_MS = 60_000;

const globalForRateLimit = globalThis as unknown as {
  __figbricksRateLimit?: RateLimitStore;
};

function getRateStore(): RateLimitStore {
  if (!globalForRateLimit.__figbricksRateLimit) {
    globalForRateLimit.__figbricksRateLimit = {
      buckets: new Map(),
      lastCleanup: Date.now(),
    };
  }
  return globalForRateLimit.__figbricksRateLimit;
}

function pruneExpired(store: RateLimitStore, now: number) {
  if (now - store.lastCleanup < CLEANUP_INTERVAL_MS && store.buckets.size < MAX_BUCKETS) {
    return;
  }
  store.lastCleanup = now;

  for (const [key, bucket] of store.buckets.entries()) {
    if (bucket.resetAt <= now) {
      store.buckets.delete(key);
    }
  }

  // Hard cap to avoid unbounded memory growth under randomized-IP floods
  while (store.buckets.size >= MAX_BUCKETS) {
    const oldest = store.buckets.keys().next().value;
    if (oldest === undefined) break;
    store.buckets.delete(oldest);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const store = getRateStore();
  const now = Date.now();
  pruneExpired(store, now);

  const existing = store.buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.buckets.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      retryAfterSeconds: 0,
    };
  }

  existing.count += 1;
  const allowed = existing.count <= limit;
  const remaining = Math.max(0, limit - existing.count);
  const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed,
    limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds,
  };
}

export function getClientIp(headers: Headers): string {
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return headers.get('x-real-ip')?.trim() || 'unknown';
}
