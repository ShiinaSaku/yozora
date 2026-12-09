import { and, desc, eq, gt, ne } from "drizzle-orm"
import { getAuthenticatorName } from "@better-auth/passkey"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { account, passkey, session, user } from "@/lib/db/auth-schema"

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

interface AccountPasskey {
  id: string
  label: string
  createdAt: number | null
  synced: boolean
  deviceType: string
}

export interface AccountOverview {
  userId: string
  emails: AccountEmail[]
  createdAt: number | null
  lastSignInAt: number | null
  passwordEnabled: boolean
  twoFactorEnabled: boolean
  passkeys: AccountPasskey[]
  sessions: AccountSession[]
}

function summarizeUserAgent(ua: string | null): {
  browser: string | null
  device: string | null
} {
  if (!ua) return { browser: null, device: null }
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/") || ua.includes("CriOS/")
      ? "Chrome"
      : ua.includes("Firefox/") || ua.includes("FxiOS/")
        ? "Firefox"
        : ua.includes("Safari/")
          ? "Safari"
          : null
  const device = /iPhone|Android|Mobile/i.test(ua)
    ? "Mobile"
    : /iPad|Tablet/i.test(ua)
      ? "Tablet"
      : "Desktop"
  return { browser, device }
}

export async function getAccountOverview(
  userId: string,
  currentSessionId: string | null
): Promise<AccountOverview> {
  const now = new Date()
  const [[userRow], credentialRows, activeSessions, passkeyRows] =
    await Promise.all([
      db.select().from(user).where(eq(user.id, userId)).limit(1),
      db
        .select({ id: account.id, password: account.password })
        .from(account)
        .where(
          and(eq(account.userId, userId), eq(account.providerId, "credential"))
        )
        .limit(1),
      db
        .select()
        .from(session)
        .where(and(eq(session.userId, userId), gt(session.expiresAt, now)))
        .orderBy(desc(session.updatedAt))
        .limit(25),
      db
        .select()
        .from(passkey)
        .where(eq(passkey.userId, userId))
        .orderBy(desc(passkey.createdAt)),
    ])

  if (!userRow) {
    throw new Error("Account not found")
  }

  return {
    userId: userRow.id,
    createdAt: userRow.createdAt.getTime(),
    lastSignInAt: activeSessions[0]?.updatedAt?.getTime() ?? null,
    passwordEnabled: Boolean(credentialRows[0]?.password),
    twoFactorEnabled: false,
    passkeys: passkeyRows.map((row) => ({
      id: row.id,
      // An unnamed credential borrows its label from the authenticator model;
      // Apple reports an all-zero AAGUID, so "Passkey" remains the fallback.
      label: row.name?.trim() || getAuthenticatorName(row.aaguid) || "Passkey",
      createdAt: row.createdAt?.getTime() ?? null,
      synced: row.backedUp,
      deviceType: row.deviceType,
    })),
    emails: [
      {
        id: userRow.id,
        email: userRow.email,
        verified: userRow.emailVerified,
        primary: true,
      },
    ],
    sessions: activeSessions.map((entry) => {
      const parsed = summarizeUserAgent(entry.userAgent)
      return {
        id: entry.id,
        current: entry.id === currentSessionId,
        status: "active",
        lastActiveAt: entry.updatedAt.getTime(),
        browser: parsed.browser,
        device: parsed.device,
        location: null,
        ip: entry.ipAddress ?? null,
      }
    }),
  }
}

export async function changePassword(
  headers: Headers,
  currentPassword: string,
  newPassword: string
): Promise<{ success: true }> {
  try {
    await auth.api.changePassword({
      headers,
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      },
    })
    return { success: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.toLowerCase().includes("invalid password")) {
      throw new Error("That current password is not correct", { cause: error })
    }
    throw new Error(message || "Could not update password", { cause: error })
  }
}

export async function revokeSessionById(
  userId: string,
  sessionId: string
): Promise<{ success: true }> {
  const deleted = await db
    .delete(session)
    .where(and(eq(session.id, sessionId), eq(session.userId, userId)))
    .returning({ id: session.id })

  if (deleted.length === 0) {
    throw new Error("Session not found")
  }
  return { success: true }
}

export async function revokeOtherSessionsForUser(
  userId: string,
  currentSessionId: string | null
): Promise<{ revoked: number }> {
  const rows = currentSessionId
    ? await db
        .delete(session)
        .where(
          and(eq(session.userId, userId), ne(session.id, currentSessionId))
        )
        .returning({ id: session.id })
    : await db
        .delete(session)
        .where(eq(session.userId, userId))
        .returning({ id: session.id })

  return { revoked: rows.length }
}
