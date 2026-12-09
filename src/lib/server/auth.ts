/**
 * Auth helpers for server code backed by Better Auth (`src/middleware.ts` sets
 * `locals.user` and `locals.session` from `auth.api.getSession`).
 */

type AuthSnapshot = {
  isAuthenticated?: boolean
  userId: string | null
  sessionId?: string | null
}

type AuthLocals = {
  user?: { id: string } | null
  session?: { id: string } | null
  auth?: () => AuthSnapshot | Promise<AuthSnapshot>
}

async function resolveAuth(locals: AuthLocals): Promise<AuthSnapshot> {
  if (locals.user?.id) {
    return {
      isAuthenticated: true,
      userId: locals.user.id,
      sessionId: locals.session?.id ?? null,
    }
  }
  if (typeof locals.auth === "function") {
    return await locals.auth()
  }
  return { isAuthenticated: false, userId: null, sessionId: null }
}

/**
 * Resolve the signed-in user's id or throw Unauthorized.
 */
export async function requireUserId(locals: AuthLocals): Promise<string> {
  const { isAuthenticated, userId } = await resolveAuth(locals)
  if ((isAuthenticated !== undefined && !isAuthenticated) || !userId) {
    throw new Error("Unauthorized")
  }
  return userId
}

/**
 * Resolve the signed-in user's id without throwing — null when signed out.
 */
export async function getUserId(locals: AuthLocals): Promise<string | null> {
  const { isAuthenticated, userId } = await resolveAuth(locals)
  if ((isAuthenticated !== undefined && !isAuthenticated) || !userId) {
    return null
  }
  return userId
}

/**
 * Resolve both the user and the active session behind a request.
 */
export async function requireSession(
  locals: AuthLocals
): Promise<{ userId: string; sessionId: string | null }> {
  const auth = await resolveAuth(locals)
  if (
    (auth.isAuthenticated !== undefined && !auth.isAuthenticated) ||
    !auth.userId
  ) {
    throw new Error("Unauthorized")
  }
  return { userId: auth.userId, sessionId: auth.sessionId ?? null }
}
