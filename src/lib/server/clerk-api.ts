/**
 * Thin Clerk Backend REST client.
 *
 * Shared by the account and deletion paths so the auth header, user-agent and
 * error shaping live in exactly one place.
 *
 * The user-agent is not cosmetic: Clerk's API is fronted by Cloudflare bot
 * management, which answers requests that arrive with a generic agent with
 * `403 error code: 1010` — verified by hand against the live API.
 */
const CLERK_API = "https://api.clerk.com/v1"
const USER_AGENT = "Yozora/1.0 (+https://yozora.moe)"

function secretKey(): string {
  const key = process.env.CLERK_SECRET_KEY
  if (!key) {
    throw new Error(
      "Account management is unavailable: CLERK_SECRET_KEY is not configured"
    )
  }
  return key
}

interface ClerkRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE"
  body?: unknown
}

export async function clerkRequest<T = unknown>(
  path: string,
  options: ClerkRequestOptions = {}
): Promise<T> {
  const response = await fetch(`${CLERK_API}${path}`, {
    method: options.method ?? "GET",
    headers: {
      authorization: `Bearer ${secretKey()}`,
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": USER_AGENT,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (!response.ok) {
    throw new Error(await describeClerkResponse(response))
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Turns Clerk's `{ errors: [{ message, long_message }] }` into one readable line. */
async function describeClerkResponse(response: Response): Promise<string> {
  const fallback = `Clerk rejected the request (${response.status})`
  try {
    const payload = (await response.json()) as {
      errors?: Array<{ message?: string; long_message?: string }>
    }
    const detail = payload.errors?.[0]?.long_message ?? payload.errors?.[0]?.message
    return detail ? `${detail} (${response.status})` : fallback
  } catch {
    return fallback
  }
}

export function describeClerkError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
