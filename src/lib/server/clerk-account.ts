/**
 * Account management via Clerk's official Backend SDK (`@clerk/astro/server`).
 *
 * Email address verification codes cannot be sent or verified through Clerk's
 * Backend API (`api.clerk.com/v1`), so email changes use the client-side
 * `UserResource` (`createEmailAddress` -> `prepareVerification` ->
 * `attemptVerification` -> `update({ primaryEmailAddressId })`).
 *
 * Notes that matter:
 * - Password changes verify the current password first via `verifyPassword`.
 * - Active sessions are queried via `sessions.getSessionList({ userId })`.
 * - Single-session revocation checks `session.userId === userId` first so an
 *   authenticated caller cannot revoke another user's session.
 */
import { isClerkAPIResponseError } from "@clerk/shared/error"
import { describeClerkError, type ClerkBackendClient } from "./clerk-api"

interface AccountEmail {
  id: string
  email: string
  verified: boolean
  primary: boolean
}

interface AccountSession {
  id: string
  current: boolean
  status: string
  lastActiveAt: number | null
  browser: string | null
  device: string | null
  location: string | null
  ip: string | null
}

export interface AccountOverview {
  userId: string
  emails: AccountEmail[]
  createdAt: number | null
  lastSignInAt: number | null
  passwordEnabled: boolean
  twoFactorEnabled: boolean
  sessions: AccountSession[]
}

export async function getAccountOverview(
  client: ClerkBackendClient,
  userId: string,
  currentSessionId: string | null
): Promise<AccountOverview> {
  const [user, sessionsPage] = await Promise.all([
    client.users.getUser(userId),
    client.sessions
      .getSessionList({ userId, status: "active", limit: 25 })
      .catch(() => ({ data: [] })),
  ])

  const sessions = sessionsPage.data ?? []

  return {
    userId: user.id,
    createdAt: user.createdAt ?? null,
    lastSignInAt: user.lastSignInAt ?? null,
    passwordEnabled: Boolean(user.passwordEnabled),
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    emails: (user.emailAddresses ?? []).map((address) => ({
      id: address.id,
      email: address.emailAddress,
      verified: address.verification?.status === "verified",
      primary: address.id === user.primaryEmailAddressId,
    })),
    sessions: sessions.map((session) => {
      const activity = session.latestActivity ?? null
      const place = [activity?.city, activity?.country]
        .filter(Boolean)
        .join(", ")
      return {
        id: session.id,
        current: session.id === currentSessionId,
        status: session.status,
        lastActiveAt: session.lastActiveAt ?? null,
        browser: activity?.browserName ?? null,
        device: activity?.deviceType ?? null,
        location: place || null,
        ip: activity?.ipAddress ?? null,
      }
    }),
  }
}

/**
 * Change the password, proving the current one first.
 *
 * `verifyPassword` succeeds only for the current password; that check is the
 * whole reason this is safe to expose without Clerk's hosted UI.
 */
export async function changePassword(
  client: ClerkBackendClient,
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: true }> {
  try {
    await client.users.verifyPassword({ userId, password: currentPassword })
  } catch (error) {
    const text = describeClerkError(error).toLowerCase()
    if (
      (isClerkAPIResponseError(error) && error.status === 422) ||
      text.includes("password") ||
      text.includes("incorrect")
    ) {
      throw new Error("That current password is not correct", { cause: error })
    }
    throw new Error(describeClerkError(error), { cause: error })
  }

  try {
    await client.users.updateUser(userId, { password: newPassword })
  } catch (error) {
    throw new Error(describeClerkError(error), { cause: error })
  }

  return { success: true }
}

/**
 * Revoke a single session owned by `userId`.
 */
export async function revokeSession(
  client: ClerkBackendClient,
  userId: string,
  sessionId: string
): Promise<{ success: true }> {
  try {
    const session = await client.sessions.getSession(sessionId)
    if (session.userId !== userId) {
      throw new Error("Session not found")
    }
    await client.sessions.revokeSession(sessionId)
    return { success: true }
  } catch (error) {
    throw new Error(describeClerkError(error), { cause: error })
  }
}

/** Sign out everywhere except the session making the request. */
export async function revokeOtherSessions(
  client: ClerkBackendClient,
  userId: string,
  currentSessionId: string | null
): Promise<{ revoked: number }> {
  const { data: sessions } = await client.sessions.getSessionList({
    userId,
    status: "active",
    limit: 100,
  })

  const others = (sessions ?? []).filter(
    (session) => session.id !== currentSessionId
  )

  let revoked = 0
  for (const session of others) {
    const result = await client.sessions
      .revokeSession(session.id)
      .then(() => true)
      .catch(() => false)
    if (result) revoked++
  }

  return { revoked }
}
