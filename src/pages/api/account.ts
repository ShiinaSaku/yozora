import type { APIRoute } from "astro"
import { requireSession } from "@/lib/server/auth"
import { getAccountOverview } from "@/lib/server/account"

export const prerender = false

/**
 * GET /api/account — signed-in user's identity, sessions, and security state.
 */
export const GET: APIRoute = async (context) => {
  try {
    const { userId, sessionId } = await requireSession(context.locals)
    const account = await getAccountOverview(userId, sessionId)
    return Response.json(account, {
      headers: { "cache-control": "private, no-store" },
    })
  } catch {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "cache-control": "no-store" } }
    )
  }
}
