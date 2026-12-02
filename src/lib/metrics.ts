/**
 * Lightweight in-process metrics for upstream calls and cache effectiveness.
 *
 * Why this exists: the AniList integration has four layers (in-memory cache →
 * single-flight → Workers edge cache → upstream) and no way to tell which layer
 * is absorbing traffic. Before deciding how much of the catalog to mirror into
 * our own database, we need the real upstream call rate per operation.
 *
 * Scope and honesty about it:
 * - Counters live in module state, so they are **per isolate** on Workers and
 *   reset on cold start. They are exact in `bun run dev` / tests, and a sample
 *   in production.
 * - The durable signal is the structured log lines (`anilist.metrics.summary`,
 *   `anilist.upstream`), which Cloudflare Workers Logs aggregates across
 *   isolates because `head_sampling_rate` is 1 in wrangler.jsonc.
 * - Everything here is O(1) arithmetic on a Map. No allocations on the hot path
 *   beyond the key string, so it is safe to leave enabled in production.
 */

type Key = string

const counters = new Map<Key, number>()
const timings = new Map<Key, { total: number; count: number; max: number }>()

const startedAt = Date.now()

/** Increment a counter. Keys are dotted namespaces, e.g. `anilist.cache.edge.hit`. */
function count(key: Key, by = 1): void {
  counters.set(key, (counters.get(key) ?? 0) + by)
}

/** Record a duration sample in milliseconds. */
function timing(key: Key, ms: number): void {
  const entry = timings.get(key)
  if (!entry) {
    timings.set(key, { total: ms, count: 1, max: ms })
    return
  }
  entry.total += ms
  entry.count += 1
  if (ms > entry.max) entry.max = ms
}

/** Read a single counter (0 when never incremented). */
function getCount(key: Key): number {
  return counters.get(key) ?? 0
}

function breakdownByPrefix(prefix: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, value] of counters) {
    if (key.startsWith(prefix)) out[key.slice(prefix.length)] = value
  }
  return out
}

export interface MetricsSnapshot {
  scope: "isolate"
  since: string
  upstream: {
    total: number
    byOperation: Record<string, number>
    errors: number
    rateLimited: number
    retries: number
    latency: { count: number; avgMs: number; maxMs: number }
  }
  cache: {
    memoryHits: number
    entityMemoryHits: number
    inflightHits: number
    edgeHits: number
    edgeMisses: number
    staleServed: number
  }
  derived: {
    /** Share of requests answered without touching AniList. */
    cacheHitRate: number | null
    /** Upstream calls per non-cache-hit request, i.e. amplification factor. */
    requestsServed: number
  }
}

export function snapshotMetrics(): MetricsSnapshot {
  // Exact key, not `sumByPrefix`: the per-operation keys share this prefix, so a
  // prefix sum would count every upstream call twice.
  const upstreamTotal = getCount("anilist.upstream.request")
  const memoryHits = getCount("anilist.cache.memory.hit")
  const entityMemoryHits = getCount("anilist.cache.entity.memory.hit")
  const inflightHits = getCount("anilist.cache.inflight.hit")
  const edgeHits = getCount("anilist.cache.edge.hit")
  const edgeMisses = getCount("anilist.cache.edge.miss")

  const requestsServed =
    memoryHits + entityMemoryHits + inflightHits + edgeHits + edgeMisses
  const cacheHits = memoryHits + entityMemoryHits + inflightHits + edgeHits

  const latency = timings.get("anilist.upstream.latency")

  return {
    scope: "isolate",
    since: new Date(startedAt).toISOString(),
    upstream: {
      total: upstreamTotal,
      byOperation: breakdownByPrefix("anilist.upstream.request."),
      errors: getCount("anilist.upstream.error"),
      rateLimited: getCount("anilist.upstream.429"),
      retries: getCount("anilist.upstream.retry"),
      latency: {
        count: latency?.count ?? 0,
        avgMs: latency ? Math.round(latency.total / latency.count) : 0,
        maxMs: latency?.max ?? 0,
      },
    },
    cache: {
      memoryHits,
      entityMemoryHits,
      inflightHits,
      edgeHits,
      edgeMisses,
      staleServed: getCount("anilist.stale.served"),
    },
    derived: {
      cacheHitRate:
        requestsServed > 0
          ? Math.round((cacheHits / requestsServed) * 1000) / 10
          : null,
      requestsServed,
    },
  }
}

/** Test/reset hook, used by the metrics assertions in scripts and tests. */
export function resetMetrics(): void {
  counters.clear()
  timings.clear()
}

/* ------------------------------------------------------------------ *
 * AniList-specific helpers. Keeping the key strings here (rather than
 * inline at call sites) means the snapshot shape and the write sites can
 * never drift apart.
 * ------------------------------------------------------------------ */

const OP_RE = /\b(?:query|mutation)\s+([A-Za-z0-9_]+)/

/** GraphQL operation name from a printed document, for per-query attribution. */
export function operationName(queryString: string): string {
  return OP_RE.exec(queryString)?.[1] ?? "anonymous"
}

const SUMMARY_EVERY = 25
let upstreamSinceSummary = 0

function maybeLogSummary(): void {
  upstreamSinceSummary += 1
  if (upstreamSinceSummary < SUMMARY_EVERY) return
  upstreamSinceSummary = 0

  const snapshot = snapshotMetrics()
  // Structured single-line JSON: filterable in Cloudflare Workers Logs.
  console.log(JSON.stringify({ event: "anilist.metrics.summary", ...snapshot }))
}

function verbose(): boolean {
  return (
    process.env.ANILIST_METRICS_LOG === "1" ||
    process.env.ANILIST_METRICS_LOG === "true"
  )
}

/** An attempted AniList request (before any network result is known). */
export function upstreamRequest(op: string): void {
  count("anilist.upstream.request")
  count(`anilist.upstream.request.${op}`)
  maybeLogSummary()
}

/** A successful AniList response. */
export function upstreamOk(op: string, ms: number): void {
  timing("anilist.upstream.latency", ms)
  if (verbose()) {
    console.log(
      JSON.stringify({
        event: "anilist.upstream",
        op,
        status: "ok",
        ms: Math.round(ms),
      })
    )
  }
}

/** A failed AniList response (including 429). */
export function upstreamError(
  op: string,
  status: number | undefined,
  ms: number
): void {
  count("anilist.upstream.error")
  timing("anilist.upstream.latency", ms)
  if (status === 429) count("anilist.upstream.429")
  console.log(
    JSON.stringify({
      event: "anilist.upstream",
      op,
      status: "error",
      code: status ?? null,
      ms: Math.round(ms),
    })
  )
}

export function upstreamRetry(op: string, status: number | undefined): void {
  count("anilist.upstream.retry")
  if (verbose()) {
    console.log(
      JSON.stringify({
        event: "anilist.upstream.retry",
        op,
        code: status ?? null,
      })
    )
  }
}

export const cacheMetric = {
  memoryHit: () => count("anilist.cache.memory.hit"),
  entityMemoryHit: () => count("anilist.cache.entity.memory.hit"),
  inflightHit: () => count("anilist.cache.inflight.hit"),
  edgeHit: () => count("anilist.cache.edge.hit"),
  edgeMiss: () => count("anilist.cache.edge.miss"),
  staleServed: () => count("anilist.stale.served"),
}
