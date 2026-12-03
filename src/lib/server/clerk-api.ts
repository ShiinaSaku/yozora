import type { APIContext } from "astro"
import { clerkClient, createClerkClient } from "@clerk/astro/server"
import { isClerkAPIResponseError } from "@clerk/shared/error"

export type ClerkBackendClient = ReturnType<typeof clerkClient>

/**
 * Resolve the official Clerk Backend SDK client for the current request
 * context, or fall back to an explicit secret-key client outside requests.
 */
export function getClerkClient(context?: {
  locals: APIContext["locals"]
}): ClerkBackendClient {
  if (context) {
    return clerkClient(context as unknown as APIContext)
  }

  const secretKey =
    process.env.CLERK_SECRET_KEY || import.meta.env.CLERK_SECRET_KEY
  if (!secretKey) {
    throw new Error(
      "Account management is unavailable: CLERK_SECRET_KEY is not configured"
    )
  }

  return createClerkClient({
    secretKey,
    userAgent: "@clerk/astro@4.1.34",
  })
}

export function isClerkNotFound(error: unknown): boolean {
  return isClerkAPIResponseError(error) && error.status === 404
}

export function describeClerkError(error: unknown): string {
  if (isClerkAPIResponseError(error)) {
    const first = error.errors[0]
    const detail = first?.longMessage ?? first?.message
    if (detail) {
      return error.status ? `${detail} (${error.status})` : detail
    }
    if (error.status) {
      return `Clerk rejected the request (${error.status})`
    }
  }
  return error instanceof Error ? error.message : String(error)
}
