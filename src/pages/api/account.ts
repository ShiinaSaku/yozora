import type { APIRoute } from "astro"
import { requireSession } from "@/lib/server/auth"
import { getAccountOverview } from "@/lib/server/clerk-account"
import { getClerkClient } from "@/lib/server/clerk-api"

export const prerender = false

/**
 * GET /api/account — the signed-in user's identity, sessions and security flags.
 *
 * This backs our own Account settings UI. Clerk's hosted `<UserProfile>` used to
 * render this, which meant Clerk's chrome, Clerk's styling and a duplicated
 * profile form inside a page that already has one.
 */
export const GET: APIRoute = async (context) => {
  try {
    const { userId, sessionId } = await requireSession(context.locals)
    const account = await getAccountOverview(
      getClerkClient(context),
      userId,
      sessionId
    )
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
