import { revalidatePath, revalidateTag } from 'next/cache';

interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
  tags: string[];
  updatedAt: number;
}

interface CacheStats {
  hits: number;
  staleHits: number;
  misses: number;
  coalesced: number;
  errors: number;
  staleFallbacks: number;
}

interface CacheStore {
  entries: Map<string, CacheEntry<unknown>>;
  inFlight: Map<string, Promise<unknown>>;
  stats: CacheStats;
}

const MAX_CACHE_ENTRIES = 500;
const DEFAULT_TIMEOUT_MS = 8000;

const globalForCache = globalThis as unknown as {
  __figbricksCache?: CacheStore;
};

function getStore(): CacheStore {
  if (!globalForCache.__figbricksCache) {
    globalForCache.__figbricksCache = {
      entries: new Map(),
      inFlight: new Map(),
      stats: {
        hits: 0,
        staleHits: 0,
        misses: 0,
        coalesced: 0,
        errors: 0,
        staleFallbacks: 0,
      },
    };
  }
  return globalForCache.__figbricksCache;
}

function setEntry<T>(
  store: CacheStore,
  key: string,
  value: T,
  ttlMs: number,
  staleTtlMs: number,
  tags: string[]
) {
  const now = Date.now();

  // Refresh LRU order by deleting first if key already exists.
  if (store.entries.has(key)) {
    store.entries.delete(key);
  } else if (store.entries.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = store.entries.keys().next().value;
    if (oldestKey !== undefined) {
      store.entries.delete(oldestKey);
    }
  }

  store.entries.set(key, {
    value,
    freshUntil: now + ttlMs,
    staleUntil: now + ttlMs + staleTtlMs,
    tags,
    updatedAt: now,
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Query timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface CachedQueryOptions {
  /** Duration in ms during which the cached entry is considered completely fresh. */
  ttlMs: number;
  /** Additional duration in ms after ttlMs during which stale data is served while refreshing in background. */
  staleTtlMs: number;
  /** Tags used for targeted invalidation after writes. */
  tags: string[];
  /** Timeout for the underlying fetcher to prevent hung DB sockets from stalling workers. */
  timeoutMs?: number;
}

/**
 * High-concurrency cache wrapper with:
 * - Single-flight request coalescing (prevents cache stampede / thundering herd)
 * - Stale-While-Revalidate (zero-latency responses while refreshing in background)
 * - Stale-If-Error fallback (serves last known good response if DB transiently fails)
 */
export async function cachedQuery<T>(
  key: string,
  options: CachedQueryOptions,
  fetcher: () => Promise<T>
): Promise<T> {
  const store = getStore();
  const now = Date.now();
  const existing = store.entries.get(key) as CacheEntry<T> | undefined;

  if (existing && now < existing.freshUntil) {
    store.stats.hits += 1;
    // Touch LRU position
    store.entries.delete(key);
    store.entries.set(key, existing);
    return existing.value;
  }

  const runFetch = (): Promise<T> => {
    const active = store.inFlight.get(key) as Promise<T> | undefined;
    if (active) {
      store.stats.coalesced += 1;
      return active;
    }

    const promise = withTimeout(fetcher(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
      .then((data) => {
        setEntry(store, key, data, options.ttlMs, options.staleTtlMs, options.tags);
        return data;
      })
      .catch((err) => {
        store.stats.errors += 1;
        throw err;
      })
      .finally(() => {
        store.inFlight.delete(key);
      });

    store.inFlight.set(key, promise);
    return promise;
  };

  // Serve stale immediately while revalidating asynchronously in the background
  if (existing && now < existing.staleUntil) {
    store.stats.staleHits += 1;
    runFetch().catch((err) => {
      console.error(`[cache] Background refresh failed for "${key}":`, err?.message || err);
    });
    return existing.value;
  }

  store.stats.misses += 1;

  try {
    return await runFetch();
  } catch (err) {
    // Serve last known good value even if past staleUntil when DB is transiently unavailable
    if (existing) {
      store.stats.staleFallbacks += 1;
      console.warn(`[cache] Serving stale fallback for "${key}" after error.`);
      return existing.value;
    }
    throw err;
  }
}

/**
 * Invalidate in-memory cache entries matching any tag, plus Next.js Cache Components & paths.
 */
export function invalidateCacheTags(tags: string[], paths: string[] = []) {
  const store = getStore();
  const tagSet = new Set(tags);

  for (const [key, entry] of store.entries.entries()) {
    if (entry.tags.some((t) => tagSet.has(t))) {
      store.entries.delete(key);
    }
  }

  for (const tag of tagSet) {
    try {
      revalidateTag(tag, 'max');
    } catch {
      // Ignore if invoked outside a Next.js request context (e.g. scripts/tests)
    }
  }

  for (const path of paths) {
    try {
      revalidatePath(path);
    } catch {
      // Ignore outside request context
    }
  }
}

export function getCacheStats() {
  const store = getStore();
  return {
    entries: store.entries.size,
    maxEntries: MAX_CACHE_ENTRIES,
    inFlight: store.inFlight.size,
    ...store.stats,
  };
}

export function getCacheControlHeader(
  fresh: boolean,
  sMaxAgeSeconds: number,
  staleWhileRevalidateSeconds: number
): Record<string, string> {
  if (fresh) {
    return { 'Cache-Control': 'no-store' };
  }
  return {
    'Cache-Control': `public, s-maxage=${sMaxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`,
  };
}
