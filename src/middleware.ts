import { defineMiddleware, sequence } from "astro:middleware"

/**
 * API routes must never answer with an HTML error page or a raw stack: the
 * islands expect JSON. Page errors are re-thrown so Astro renders
 * `src/pages/500.astro` (which never shows the error to a visitor).
 */
const apiErrorBoundary = defineMiddleware(async (context, next) => {
  if (!context.url.pathname.startsWith("/api/")) return next()
  if (context.url.pathname.startsWith("/api/auth/")) return next()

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
 * Baseline security headers applied to every rendered response.
 */
const securityHeaders = defineMiddleware(async (context, next) => {
  if (context.request.signal?.aborted) {
    return new Response(null, { status: 499 })
  }

  const response = await next()
  if (context.request.signal?.aborted) {
    return new Response(null, { status: 499 })
  }

  const headers = new Headers(response.headers)
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  headers.set("X-Frame-Options", "SAMEORIGIN")
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()"
  )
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
  // Better Auth runs its own origin & CSRF validation under /api/auth/*.
  if (context.url.pathname.startsWith("/api/auth/")) return next()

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

const PUBLIC_CATALOG_EXACT = new Set([
  "/",
  "/seasonal",
  "/airing",
  "/search",
  "/radio",
  "/about",
  "/assets",
  "/updates",
  "/pricing",
  "/privacy",
  "/terms",
  "/sitemap.xml",
  "/rss.xml",
  "/airing.ics",
  "/robots.txt",
  "/api/trending",
  "/api/search",
  "/api/health",
  "/api/metrics",
  "/api/batch-anime",
])

const PUBLIC_CATALOG_PREFIXES = [
  "/seasonal/",
  "/airing/",
  "/anime/",
  "/character/",
  "/updates/",
  "/guides/",
]

function isPublicCatalogPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  if (PUBLIC_CATALOG_EXACT.has(normalized)) return true
  return PUBLIC_CATALOG_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function setEmptySession(locals: App.Locals) {
  locals.user = null
  locals.session = null
  locals.auth = async () => ({
    isAuthenticated: false,
    userId: null,
    sessionId: null,
  })
}

const sessionResolver = defineMiddleware(async (context, next) => {
  const { pathname } = context.url
  const isPublicCatalog =
    ["GET", "HEAD"].includes(context.request.method) &&
    isPublicCatalogPath(pathname)

  if (isPublicCatalog || pathname.startsWith("/api/auth/")) {
    setEmptySession(context.locals)
    return next()
  }

  try {
    const { auth } = await import("@/lib/auth")
    const result = await auth.api.getSession({
      headers: context.request.headers,
    })
    context.locals.user = result?.user ?? null
    context.locals.session = result?.session ?? null
    context.locals.auth = async () => ({
      isAuthenticated: Boolean(result?.user?.id),
      userId: result?.user?.id ?? null,
      sessionId: result?.session?.id ?? null,
    })
  } catch {
    setEmptySession(context.locals)
  }

  return next()
})

export const onRequest = sequence(
  apiErrorBoundary,
  securityHeaders,
  sessionResolver,
  csrfProtection
)
