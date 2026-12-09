import { createHmac } from "node:crypto"
import {
  APIError,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
  isAPIError,
} from "better-auth/api"
import { z } from "zod"

const plausibleEmail = z.email().max(254)
const normalizedEmail = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : ""
const validOtp = (value: unknown) =>
  typeof value === "string" && /^\d{6}$/.test(value)
export const emailAuthRateRules = {
  "/email-otp/send-verification-otp": { window: 60, max: 3 },
  "/sign-in/email-otp": { window: 300, max: 8 },
  "/email-otp/verify-email": { window: 300, max: 8 },
  "/email-otp/request-email-change": { window: 300, max: 5 },
  "/email-otp/change-email": { window: 300, max: 5 },
  "/sign-in/magic-link": { window: 60, max: 3 },
  "/request-password-reset": { window: 60, max: 3 },
  "/reset-password": { window: 300, max: 5 },
}

export const blockedLegacyEmailPaths = [
  "/change-email",
  "/send-verification-email",
  "/verify-email",
  "/email-otp/check-verification-otp",
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
]

const otpSent = { success: true }
const resetSent = {
  status: true,
  message:
    "If this email exists in our system, check your email for the reset link",
}
const badCode = () =>
  APIError.fromStatus("BAD_REQUEST", {
    code: "INVALID_OTP",
    message: "Invalid or expired code",
  })
const noSession = () =>
  APIError.fromStatus("UNAUTHORIZED", {
    message: "Sign in to verify this email",
  })

export function emailAuthDigest(secret: string, scope: string, value: string) {
  return createHmac("sha256", secret)
    .update(`yozora:${scope}:`)
    .update(value)
    .digest("base64url")
}

export function createEmailAuthHooks(deps: {
  available: () => boolean
  reserve: (scope: string, email: string) => Promise<boolean>
}) {
  return {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path
      const adapter = ctx.context.internalAdapter
      // The email sign-in endpoints do a fresh lookup inside
      // the plugin. Narrow that lookup too, not just the preflight: never let
      // the primary email proof code promote a replacement unverified account.
      const verifiedOnly: typeof adapter.findUserByEmail = async (
        email,
        options
      ) => {
        const found = await adapter.findUserByEmail(email, options)
        return found?.user.emailVerified ? found : null
      }
      if (path === "/sign-in/email-otp" || path === "/magic-link/verify") {
        if (!deps.available()) throw badCode()
        if (path === "/sign-in/email-otp" && !validOtp(ctx.body?.otp))
          throw badCode()
        return {
          context: {
            context: { internalAdapter: { findUserByEmail: verifiedOnly } },
          },
        }
      }

      if (
        path === "/email-otp/send-verification-otp" ||
        path === "/sign-in/magic-link" ||
        path === "/request-password-reset"
      ) {
        const result =
          path === "/email-otp/send-verification-otp"
            ? otpSent
            : path === "/request-password-reset"
              ? resetSent
              : { status: true }
        const parsed = plausibleEmail.safeParse(
          normalizedEmail(ctx.body?.email)
        )
        if (!parsed.success)
          throw APIError.fromStatus("BAD_REQUEST", {
            message: "Enter a valid email address",
          })
        const email = parsed.data
        if (!deps.available()) return result
        if (path === "/email-otp/send-verification-otp") {
          if (ctx.body.type === "email-verification") {
            const session = await getAuthoritativeSessionFromCtx(ctx)
            if (session?.user.email.toLowerCase() !== email) throw noSession()
          } else if (ctx.body.type !== "sign-in") {
            throw APIError.fromStatus("BAD_REQUEST", {
              message: "Invalid verification purpose",
            })
          } else if (!(await verifiedOnly(email))) {
            return result
          }
        } else if (!(await verifiedOnly(email))) {
          return result
        }
        const scope =
          path === "/email-otp/send-verification-otp" ? ctx.body.type : path
        if (!(await deps.reserve(scope, email))) return result
        if (path === "/request-password-reset") {
          // Bind a reset token to the mailbox that received it, not only to a
          // stable user ID. Outstanding tokens stop working after email change.
          const create: typeof adapter.createVerificationValue = async (data) =>
            adapter.createVerificationValue(
              data.identifier.startsWith("reset-password:")
                ? { ...data, value: JSON.stringify({ id: data.value, email }) }
                : data
            )
          return {
            context: {
              body: { ...ctx.body, email },
              context: {
                internalAdapter: {
                  findUserByEmail: verifiedOnly,
                  createVerificationValue: create,
                },
              },
            },
          }
        }
        return { context: { body: { ...ctx.body, email } } }
      }

      if (
        path === "/email-otp/verify-email" ||
        path === "/email-otp/request-email-change" ||
        path === "/email-otp/change-email"
      ) {
        if (!deps.available()) throw badCode()
        const session = await getAuthoritativeSessionFromCtx(ctx)
        if (
          !session ||
          (path !== "/email-otp/verify-email" && !session.user.emailVerified)
        )
          throw noSession()
        if (path === "/email-otp/verify-email") {
          const email = normalizedEmail(ctx.body?.email)
          if (
            session.user.emailVerified ||
            email !== session.user.email.toLowerCase()
          )
            throw noSession()
          if (!validOtp(ctx.body?.otp)) throw badCode()
          const updateVerified: typeof adapter.updateUser = async (id) =>
            adapter.updateUser(id, { emailVerified: true })
          const ownAccount: typeof adapter.findUserByEmail = async (
            address,
            options
          ) => {
            const found = await adapter.findUserByEmail(address, options)
            return found?.user.id === session.user.id ? found : null
          }
          return {
            context: {
              body: { ...ctx.body, email },
              context: {
                internalAdapter: {
                  findUserByEmail: ownAccount,
                  updateUser: updateVerified,
                },
              },
            },
          }
        }
        if (!validOtp(ctx.body?.otp)) throw badCode()
      }

      if (path === "/reset-password") {
        if (!deps.available())
          throw APIError.fromStatus("BAD_REQUEST", {
            message: "Invalid or expired reset link",
          })
        const forCurrentMailbox = async (
          record: Awaited<ReturnType<typeof adapter.findVerificationValue>>
        ) => {
          if (!record) return null
          try {
            const { id, email } = JSON.parse(record.value) as {
              id?: string
              email?: string
            }
            if (!id || !email) return null
            const account = await adapter.findUserById(id)
            return account?.emailVerified &&
              account.email.toLowerCase() === email
              ? { ...record, value: id }
              : null
          } catch (error) {
            if (error instanceof SyntaxError) return null
            throw error
          }
        }
        return {
          context: {
            context: {
              internalAdapter: {
                findVerificationValue: async (id: string) =>
                  forCurrentMailbox(await adapter.findVerificationValue(id)),
                consumeVerificationValue: async (id: string) =>
                  forCurrentMailbox(await adapter.consumeVerificationValue(id)),
              },
            },
          },
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (
        (ctx.path === "/sign-in/email-otp" ||
          ctx.path === "/email-otp/verify-email") &&
        isAPIError(ctx.context.returned) &&
        [
          "INVALID_OTP",
          "OTP_EXPIRED",
          "TOO_MANY_ATTEMPTS",
          "USER_NOT_FOUND",
        ].includes(ctx.context.returned.body?.code ?? "")
      ) {
        throw badCode()
      }
    }),
  }
}
