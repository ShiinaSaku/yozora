/**
 * Auth helpers for server code. Clerk is wired through `src/middleware.ts`
 * (`clerkMiddleware`), so any request context (pages, endpoints, actions)
 * exposes `locals.auth()` from `@clerk/astro/server`.
 */

type AuthLocals = {
  auth: () => Promise<{
    isAuthenticated: boolean
    userId: string | null
    sessionId?: string | null
  }>
}

/**
 * Resolve the signed-in user's id or throw Unauthorized.
 * Shared by Astro Actions and any on-demand server code.
 */
export async function requireUserId(locals: AuthLocals): Promise<string> {
  const { isAuthenticated, userId } = await locals.auth()
  if (!isAuthenticated || !userId) {
    throw new Error("Unauthorized")
  }
  return userId
}

/**
 * Resolve the signed-in user's id without throwing — null when signed out.
 */
export async function getUserId(locals: AuthLocals): Promise<string | null> {
  const { isAuthenticated, userId } = await locals.auth()
  if (!isAuthenticated || !userId) {
    return null
  }
  return userId
}

/**
 * Resolve both the user and the session behind a request.
 *
 * Session-scoped actions ("sign out of every other device") need to know which
 * session to keep, and only the raw auth object carries that.
 */
export async function requireSession(
  locals: AuthLocals
): Promise<{ userId: string; sessionId: string | null }> {
  const auth = await locals.auth()
  if (!auth.isAuthenticated || !auth.userId) {
    throw new Error("Unauthorized")
  }
  return { userId: auth.userId, sessionId: auth.sessionId ?? null }
}
