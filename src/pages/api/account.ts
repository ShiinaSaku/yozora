import type { APIRoute } from "astro"
import { requireSession } from "@/lib/server/auth"
import { getAccountOverview } from "@/lib/server/clerk-account"

export const prerender = false

/**
 * GET /api/account — the signed-in user's identity, sessions and security flags.
 *
 * This backs our own Account settings UI. Clerk's hosted `<UserProfile>` used to
 * render this, which meant Clerk's chrome, Clerk's styling and a duplicated
 * profile form inside a page that already has one.
 */
export const GET: APIRoute = async ({ locals }) => {
  try {
    const { userId, sessionId } = await requireSession(locals as never)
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
