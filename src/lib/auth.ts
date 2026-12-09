import { betterAuth } from "better-auth"
import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { hashPassword, verifyPassword } from "better-auth/crypto"
import { emailOTP } from "better-auth/plugins/email-otp"
import { magicLink } from "better-auth/plugins/magic-link"
import { compare } from "bcryptjs"
import { eq } from "drizzle-orm"
import { db, isUniqueViolation } from "@/lib/db"
import * as authSchema from "@/lib/db/auth-schema"
import { userProfiles } from "@/lib/db/schema"
import {
  createPasskeyPlugin,
  resolvePasskeySite,
} from "@/lib/server/auth-passkey"
import {
  blockedLegacyEmailPaths,
  createEmailAuthHooks,
  emailAuthDigest,
  emailAuthRateRules,
} from "@/lib/server/auth-email-policy"
import { reserveAuthEmail } from "@/lib/server/auth-email-rate"
import { deliverAuthEmail } from "@/lib/server/auth-email-tasks"
import {
  isEmailConfigured,
  sendAuthEmail,
  sendOtpEmail,
} from "@/lib/server/email"

function readEnv(key: string): string | undefined {
  return (
    process.env[key] ||
    (import.meta as { env?: Record<string, string | undefined> }).env?.[key]
  )
}

function buildSocialProviders() {
  const providers: Record<string, { clientId: string; clientSecret: string }> =
    {}

  const googleId = readEnv("GOOGLE_CLIENT_ID")
  const googleSecret = readEnv("GOOGLE_CLIENT_SECRET")
  if (googleId && googleSecret) {
    providers.google = { clientId: googleId, clientSecret: googleSecret }
  }

  const twitterId = readEnv("TWITTER_CLIENT_ID")
  const twitterSecret = readEnv("TWITTER_CLIENT_SECRET")
  if (twitterId && twitterSecret) {
    providers.twitter = { clientId: twitterId, clientSecret: twitterSecret }
  }

  const githubId = readEnv("GITHUB_CLIENT_ID")
  const githubSecret = readEnv("GITHUB_CLIENT_SECRET")
  if (githubId && githubSecret) {
    providers.github = { clientId: githubId, clientSecret: githubSecret }
  }

  return providers
}

export type SocialProvider = "google" | "twitter" | "github"

export function getEnabledSocialProviders(): SocialProvider[] {
  const configured = buildSocialProviders()
  return (["google", "github", "twitter"] as const).filter((key) =>
    Boolean(configured[key])
  )
}

function sanitizeHandleCandidate(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, 30)
  return cleaned && cleaned !== "me" ? cleaned : ""
}

export async function provisionUserProfile(created: {
  id: string
  name?: string | null
  email: string
  image?: string | null
}) {
  const emailPrefix = created.email.split("@")[0] ?? ""
  const preferred =
    sanitizeHandleCandidate(created.name || emailPrefix) ||
    `user_${created.id.slice(-8).toLowerCase()}`
  const fallbackHandle = `user_${created.id.slice(-8).toLowerCase()}`
  const displayName =
    created.name?.trim() || emailPrefix.trim() || "Yozora Member"

  try {
    await db
      .insert(userProfiles)
      .values({
        userId: created.id,
        handle: preferred,
        displayName,
        avatarUrl: created.image || null,
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: userProfiles.userId })
  } catch (error) {
    if (!isUniqueViolation(error)) throw error
    await db
      .insert(userProfiles)
      .values({
        userId: created.id,
        handle: fallbackHandle,
        displayName,
        avatarUrl: created.image || null,
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: userProfiles.userId })
  }
}

const appUrl =
  readEnv("BETTER_AUTH_URL") ||
  readEnv("PUBLIC_APP_URL") ||
  "https://yozora.moe"

const isDevelopment =
  import.meta.env?.DEV ?? process.env.NODE_ENV === "development"

const authSecret = readEnv("BETTER_AUTH_SECRET") || readEnv("AUTH_SECRET")

export function isEmailOtpAvailable(): boolean {
  return Boolean(authSecret && isEmailConfigured())
}

async function reserveEmail(flow: string, email: string) {
  return Boolean(
    authSecret && (await reserveAuthEmail(authSecret, flow, email))
  )
}

export const auth = betterAuth({
  appName: "Yozora",
  baseURL: appUrl,
  secret: authSecret,
  trustedOrigins: [resolvePasskeySite(appUrl, isDevelopment).origin],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Keep WebCrypto scrypt for new accounts while verifying migrated Clerk
    // bcrypt ($2a$/$2b$/$2y$) digests in pure JS on Cloudflare Workers.
    password: {
      hash: (password) => hashPassword(password),
      verify: async ({ hash, password }) =>
        hash.startsWith("$2")
          ? compare(password, hash)
          : verifyPassword({ hash, password }),
    },
    // Preserve signup and password access for legacy unverified users. Proof
    // of the inbox is required for email-based access, not credential sign-in.
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, token }) => {
      const url = new URL("/reset-password", appUrl)
      url.searchParams.set("token", token)
      await deliverAuthEmail(() =>
        sendAuthEmail({
          to: user.email,
          kind: "reset-password",
          url: url.toString(),
        })
      )
    },
  },
  // Verification is OTP-only and requires the existing signed-in account.
  emailVerification: { autoSignInAfterVerification: false },
  disabledPaths: blockedLegacyEmailPaths,
  hooks: createEmailAuthHooks({
    available: isEmailOtpAvailable,
    reserve: reserveEmail,
  }),
  plugins: [
    magicLink({
      expiresIn: 60 * 10,
      disableSignUp: true,
      storeToken: "hashed",
      async sendMagicLink({ email, url }) {
        await deliverAuthEmail(() =>
          sendAuthEmail({ to: email, kind: "magic-link", url })
        )
      },
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 5 * 60,
      allowedAttempts: 3,
      disableSignUp: true,
      // A keyed digest prevents a verification-table leak from permitting an
      // offline search of the million possible six-digit codes.
      storeOTP: {
        hash: async (otp) => {
          if (!authSecret)
            throw new Error("Email OTP signing secret not configured")
          return emailAuthDigest(authSecret, "otp", otp)
        },
      },
      changeEmail: {
        enabled: true,
        verifyCurrentEmail: true,
      },
      async sendVerificationOTP({ email, otp, type }) {
        await deliverAuthEmail(async () => {
          // The new address is only known after validating the current code.
          if (type === "change-email" && !(await reserveEmail(type, email)))
            return
          await sendOtpEmail({ to: email, otp, type })
        })
      },
    }),
    createPasskeyPlugin(appUrl, isDevelopment),
  ],
  socialProviders: buildSocialProviders(),
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "github", "twitter"],
    },
  },
  user: {
    changeEmail: { enabled: false, updateEmailWithoutVerification: false },
    deleteUser: {
      enabled: true,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
      strategy: "compact",
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: emailAuthRateRules,
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await provisionUserProfile(user).catch((err) => {
            console.warn(
              "[auth] profile auto-provision failed:",
              err instanceof Error ? err.message : err
            )
          })
        },
      },
      update: {
        after: async (user) => {
          const [existing] = await db
            .select({
              displayName: userProfiles.displayName,
              avatarUrl: userProfiles.avatarUrl,
            })
            .from(userProfiles)
            .where(eq(userProfiles.userId, user.id))
            .limit(1)
            .catch(() => [])
          if (!existing) return

          const nextDisplayName =
            !existing.displayName && user.name ? user.name : undefined
          const nextAvatarUrl =
            !existing.avatarUrl && user.image ? user.image : undefined
          if (!nextDisplayName && !nextAvatarUrl) return

          await db
            .update(userProfiles)
            .set({
              ...(nextDisplayName ? { displayName: nextDisplayName } : {}),
              ...(nextAvatarUrl ? { avatarUrl: nextAvatarUrl } : {}),
              updatedAt: new Date(),
            })
            .where(eq(userProfiles.userId, user.id))
            .catch(() => {})
        },
      },
    },
  },
})
