/**
 * Two-tier cache with zero paid-service dependencies:
 *
 * - L1: per-isolate in-process memory, owned by each data module (the
 *   AniList and AnimeThemes clients).
 * - L2: the Cloudflare Workers Cache API (`caches.default`). It is part of the
 *   normal CDN cache, is free on every plan, and has no command quota — unlike
 *   a hosted Redis, which previously breached its 500k commands/month limit.
 *
 * Keys are mapped onto a synthetic URL namespace so the platform cache treats
 * them as first-class cacheable responses. When the Cache API is unavailable
 * (plain Node SSR / `bun run dev`), L2 is skipped and only L1 applies.
 */

const KEY_PREFIX = "yozora:v1"
const CACHE_ORIGIN = "cache.yozora.internal"
const DEFAULT_TTL_SECONDS = 60 * 60

type EdgeCacheStorage = CacheStorage & { default?: Cache }

function getEdgeCache(): Cache | null {
  const storage = (globalThis as { caches?: EdgeCacheStorage }).caches
  return storage?.default ?? null
}

/** Returns true if the platform edge cache is usable in this runtime. */
export function isEdgeCacheConfigured(): boolean {
  return getEdgeCache() !== null
}

function resolveKey(
  key: string,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): { request: Request; ttl: number } {
  const prefixed = key.startsWith(`${KEY_PREFIX}:`)
    ? key
    : `${KEY_PREFIX}:${key}`
  return {
    request: new Request(`https://${CACHE_ORIGIN}/${prefixed}`),
    ttl: Math.max(1, Math.round(ttlSeconds)),
  }
}

/** Parses the freshness metadata stamped onto a cached response. */
function readFreshness(
  response: Response
): { ageMs: number; ttlMs: number } | null {
  const storedAt = Number(response.headers.get("x-yz-stored-at"))
  const ttl = Number(response.headers.get("x-yz-ttl"))
  if (!Number.isFinite(storedAt) || !Number.isFinite(ttl)) return null
  return { ageMs: Date.now() - storedAt, ttlMs: ttl * 1000 }
}

/** Retrieves a deserialized value from the edge cache. Returns null on miss or error. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const cache = getEdgeCache()
  if (!cache) return null

  try {
    const { request } = resolveKey(key)
    const response = await cache.match(request)
    if (!response) return null
    // Freshness is enforced by us (the synthetic origin URL has no Date
    // semantics a plain match() would respect reliably).
    const freshness = readFreshness(response)
    if (freshness && freshness.ageMs > freshness.ttlMs) return null
    return (await response.json()) as T
  } catch (error) {
    console.warn(
      "[Cache] Edge cache read failed:",
      error instanceof Error ? error.message : error
    )
    return null
  }
}

/**
 * Retrieves a value ignoring freshness — the fail-open fallback for upstream
 * outages. "Stale beats broken": a page renders with slightly old data rather
 * than failing because its TTL expired during an upstream blip.
 */
export async function cacheGetStale<T>(key: string): Promise<T | null> {
  const cache = getEdgeCache()
  if (!cache) return null

  try {
    const { request } = resolveKey(key)
    const response = await cache.match(request)
    if (!response) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

/** Sets a value in the edge cache with an expiration in seconds. */
export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds = DEFAULT_TTL_SECONDS
): Promise<void> {
  const cache = getEdgeCache()
  if (!cache) return

  try {
    const { request, ttl } = resolveKey(key, ttlSeconds)
    await cache.put(
      request,
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": `public, max-age=${ttl}`,
          "x-yz-stored-at": String(Date.now()),
          "x-yz-ttl": String(ttl),
        },
      })
    )
  } catch (error) {
    console.warn(
      "[Cache] Edge cache write failed:",
      error instanceof Error ? error.message : error
    )
  }
}

/** Reads multiple values in parallel. Each key is one free cache lookup. */
export async function cacheMGet<T>(keys: string[]): Promise<(T | null)[]> {
  if (keys.length === 0) return []
  return Promise.all(keys.map((key) => cacheGet<T>(key)))
}

/** Writes multiple items in parallel with individual TTLs. */
export async function cacheMSet<T>(
  items: Array<{ key: string; value: T; ttlSeconds?: number }>
): Promise<void> {
  if (items.length === 0) return
  await Promise.all(
    items.map((item) =>
      cacheSet(item.key, item.value, item.ttlSeconds ?? DEFAULT_TTL_SECONDS)
    )
  )
}
