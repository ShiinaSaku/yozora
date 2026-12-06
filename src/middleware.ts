import { clerkMiddleware } from "@clerk/astro/server"
import { defineMiddleware, sequence } from "astro:middleware"

/**
 * API routes must never answer with an HTML error page or a raw stack: the
 * islands expect JSON. Page errors are re-thrown so Astro renders
 * `src/pages/500.astro` (which never shows the error to a visitor).
 */
const apiErrorBoundary = defineMiddleware(async (context, next) => {
  if (!context.url.pathname.startsWith("/api/")) return next()

  try {
    return await next()
  } catch (error) {
    console.error(
      `[api] ${context.request.method} ${context.url.pathname}:`,
      error instanceof Error ? error.message : error
    )
    return Response.json(
      { error: "Service temporarily unavailable" },
      { status: 503, headers: { "cache-control": "no-store" } }
    )
  }
})

/**
 * Baseline hardening applied to every response the Worker renders. A full CSP is
 * intentionally not set here: Clerk's hosted UI, the YouTube embeds and the
 * inline theme script all need origin/script allowances, so that is a separate
 * change with its own verification rather than a one-line default.
 */
const securityHeaders = defineMiddleware(async (context, next) => {
  const response = await next()

  const headers = new Headers(response.headers)
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  headers.set("X-Frame-Options", "SAMEORIGIN")
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  )
  // Ignored over plain HTTP (dev); honoured for the HTTPS deployment.
  headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains"
  )
  if ((headers.get("content-type") || "").includes("text/html")) {
    headers.append(
      "Link",
      '</llms.txt>; rel="describedby"; type="text/plain", </okf/index.md>; rel="describedby"; type="text/markdown"'
    )
  }

  // Error responses are request-specific; never let an edge cache keep them.
  if (response.status === 404 || response.status >= 500) {
    if (context.cache?.enabled) context.cache.set(false)
    headers.set("Cache-Control", "no-store, max-age=0")
    headers.delete("Cloudflare-CDN-Cache-Control")
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
})

const csrfProtection = defineMiddleware(async (context, next) => {
  // Mutating requests must be same-origin: state-changing endpoints and actions
  // are CSRF-protected by verifying the request origin against the site origin.
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(
    context.request.method
  )
  if (isMutation) {
    const requestOrigin = context.request.headers.get("origin")
    if (requestOrigin) {
      try {
        if (new URL(requestOrigin).host !== new URL(context.request.url).host) {
          return new Response("Cross-origin request blocked", { status: 403 })
        }
      } catch {
        return new Response("Invalid origin header", { status: 403 })
      }
    }
  }
  return next()
})

const clerk = clerkMiddleware()
const publicCatalog = defineMiddleware((context, next) => {
  const isPublicCatalog =
    ["GET", "HEAD"].includes(context.request.method) &&
    ["/", "/seasonal", "/seasonal/"].includes(context.url.pathname)

  // These pages render the same public catalog for everyone. Like prerendered
  // pages, they use Clerk client-side rather than embedding per-user SSR data.
  if (isPublicCatalog) return next()

  // Astro's cache layer can return a Response with immutable headers. Clerk
  // appends auth headers after `next()` resolves, so hand it a mutable clone.
  return clerk(context, async () => {
    const response = await next()
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers),
    })
  })
})

export const onRequest = sequence(
  apiErrorBoundary,
  securityHeaders,
  publicCatalog,
  csrfProtection
)
