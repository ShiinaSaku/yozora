/**
 * Account management on our own terms.
 *
 * Clerk's hosted `<UserProfile>` widget duplicated half of our own profile form
 * (name, avatar) and buried the parts we actually wanted (password, sessions,
 * email) behind Clerk's chrome and styling. These helpers talk to the Clerk
 * Backend REST API directly so the Account tab is our own UI, rendered with our
 * own components, and Clerk stays an identity provider rather than a surface
 * users see.
 *
 * Notes that matter:
 * - Clerk sits behind Cloudflare bot management; requests with a generic
 *   user-agent are answered `403 error code: 1010`. The UA below is required.
 * - Password changes are verified against the current password first. The
 *   Backend API would happily set a new password without it, but shipping that
 *   would let anyone with a stolen session take over the account permanently.
 */
import { describeClerkError, clerkRequest } from "./clerk-api"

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

interface ClerkUser {
  id: string
  primary_email_address_id: string | null
  email_addresses: Array<{
    id: string
    email_address: string
    verification: { status: string | null } | null
  }>
  created_at: number | null
  last_sign_in_at: number | null
  password_enabled?: boolean
  two_factor_enabled?: boolean
}

interface ClerkSession {
  id: string
  status: string
  last_active_at: number | null
  latest_activity?: {
    browser_name?: string | null
    device_type?: string | null
    ip_address?: string | null
    city?: string | null
    country?: string | null
  } | null
}

export async function getAccountOverview(
  userId: string,
  currentSessionId: string | null
): Promise<AccountOverview> {
  const [user, sessions] = await Promise.all([
    clerkRequest<ClerkUser>(`/users/${encodeURIComponent(userId)}`),
    clerkRequest<ClerkSession[]>(
      `/users/${encodeURIComponent(userId)}/sessions?status=active&limit=25`
    ).catch(() => [] as ClerkSession[]),
  ])

  return {
    userId: user.id,
    createdAt: user.created_at ?? null,
    lastSignInAt: user.last_sign_in_at ?? null,
    passwordEnabled: Boolean(user.password_enabled),
    twoFactorEnabled: Boolean(user.two_factor_enabled),
    emails: (user.email_addresses ?? []).map((address) => ({
      id: address.id,
      email: address.email_address,
      verified: address.verification?.status === "verified",
      primary: address.id === user.primary_email_address_id,
    })),
    sessions: (sessions ?? []).map((session) => {
      const activity = session.latest_activity ?? null
      const place = [activity?.city, activity?.country]
        .filter(Boolean)
        .join(", ")
      return {
        id: session.id,
        current: session.id === currentSessionId,
        status: session.status,
        lastActiveAt: session.last_active_at ?? null,
        browser: activity?.browser_name ?? null,
        device: activity?.device_type ?? null,
        location: place || null,
        ip: activity?.ip_address ?? null,
      }
    }),
  }
}

/**
 * Change the password, proving the current one first.
 *
 * `verify_password` returns 200 for a correct password and 4xx otherwise; that
 * check is the whole reason this is safe to expose without Clerk's UI.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: true }> {
  try {
    await clerkRequest(`/users/${encodeURIComponent(userId)}/verify_password`, {
      method: "POST",
      body: { password: currentPassword },
    })
  } catch (error) {
    const text = describeClerkError(error).toLowerCase()
    if (text.includes("password") || text.includes("incorrect")) {
      throw new Error("That current password is not correct", { cause: error })
    }
    throw error
  }

  await clerkRequest(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: { password: newPassword },
  })

  return { success: true }
}

/** Start an email change: Clerk creates the address and mails a code. */
export async function startEmailChange(
  userId: string,
  email: string
): Promise<{ emailId: string }> {
  const address = await clerkRequest<{ id: string }>(`/email_addresses`, {
    method: "POST",
    body: { user_id: userId, email_address: email, notify: true },
  })
  return { emailId: address.id }
}

/**
 * Finish an email change with the code Clerk mailed.
 *
 * Making the address primary only after successful verification prevents a typo
 * from locking the user out of their own account.
 */
export async function verifyEmailChange(
  userId: string,
  emailId: string,
  code: string
): Promise<{ success: true }> {
  await clerkRequest(
    `/email_addresses/${encodeURIComponent(emailId)}/attempt_verification`,
    { method: "POST", body: { code } }
  )

  await clerkRequest(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: { primary_email_address_id: emailId },
  })

  return { success: true }
}

export async function revokeSession(
  sessionId: string
): Promise<{ success: true }> {
  await clerkRequest(`/sessions/${encodeURIComponent(sessionId)}/revoke`, {
    method: "POST",
  })
  return { success: true }
}

/** Sign out everywhere except the session making the request. */
export async function revokeOtherSessions(
  userId: string,
  currentSessionId: string | null
): Promise<{ revoked: number }> {
  const sessions = await clerkRequest<ClerkSession[]>(
    `/users/${encodeURIComponent(userId)}/sessions?status=active&limit=100`
  )

  const others = (sessions ?? []).filter(
    (session) => session.id !== currentSessionId
  )

  for (const session of others) {
    await clerkRequest(`/sessions/${encodeURIComponent(session.id)}/revoke`, {
      method: "POST",
    }).catch(() => undefined)
  }

  return { revoked: others.length }
}
