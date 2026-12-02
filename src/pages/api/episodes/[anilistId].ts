import type { APIRoute } from "astro"
import { getUserId } from "@/lib/server/auth"
import { listEpisodeProgress } from "@/lib/server/episodes"

export const prerender = false

/**
 * GET /api/episodes/:anilistId?limit=N — per-episode watch state for one anime.
 *
 * `limit` is the catalog's episode count; the database only stores episodes that
 * were actually marked, so the client tells us how far the grid should go.
 */
export const GET: APIRoute = async ({ params, url, locals }) => {
  const userId = await getUserId(locals as never)
  if (!userId) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "cache-control": "no-store" } }
    )
  }

  const anilistId = Number.parseInt(params.anilistId ?? "", 10)
  if (!Number.isInteger(anilistId) || anilistId <= 0) {
    return Response.json(
      { error: "Invalid id" },
      { status: 400, headers: { "cache-control": "no-store" } }
    )
  }

  const requested = Number.parseInt(url.searchParams.get("limit") ?? "0", 10)
  const limit = Number.isInteger(requested)
    ? Math.min(Math.max(requested, 0), 2000)
    : 0

  const episodes = await listEpisodeProgress(userId, anilistId, limit)
  return Response.json(episodes, {
    headers: { "cache-control": "private, no-store" },
  })
}
