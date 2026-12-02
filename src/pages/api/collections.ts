import type { APIRoute } from "astro"
import { getUserId } from "@/lib/server/auth"
import { listMyCollections } from "@/lib/server/collections"

export const prerender = false

/**
 * GET /api/collections — the signed-in user's collections with their AniList ids.
 */
export const GET: APIRoute = async ({ locals }) => {
  const userId = await getUserId(locals as never)
  if (!userId) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "cache-control": "no-store" } }
    )
  }

  const collections = await listMyCollections(userId)
  return Response.json(collections, {
    // Per-user: never cached anywhere.
    headers: { "cache-control": "private, no-store" },
  })
}
