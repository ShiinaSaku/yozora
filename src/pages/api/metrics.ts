import type { APIRoute } from "astro"
import { snapshotMetrics } from "@/lib/metrics"

export const prerender = false

/**
 * GET /api/metrics — AniList upstream call rate and cache hit/miss counters.
 *
 * Counters are per isolate and reset on cold start (see src/lib/metrics.ts), so
 * treat this as a spot-check. The durable accounting for the same numbers is the
 * structured `anilist.metrics.summary` log line emitted every 25 upstream calls,
 * which Workers Logs aggregates across isolates.
 */
export const GET: APIRoute = async () =>
  Response.json(snapshotMetrics(), {
    headers: {
      // Never cache: the whole point is the current state of this isolate.
      "cache-control": "no-store",
    },
  })
