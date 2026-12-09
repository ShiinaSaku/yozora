/*
 * Yozora service worker.
 *
 * Deliberately narrow. The rule that matters: this app renders per-user data on
 * the same origins as public pages, so a naive "cache every navigation" worker
 * would write one signed-in user's library into a cache another user (or the
 * same user signed out) could read. Only the static offline document is precached.
 *
 * Cached:
 *   - /_astro/*  build assets. Content-hashed and immutable, so cache-first is
 *                always correct and makes repeat navigations instant.
 *   - /offline.html  the navigation fallback when the network is gone.
 *
 * Never touched:
 *   - /api/*     responses are user-specific.
 *   - anything cross-origin.
 *   - HTML navigations (network-first, fall back to the offline page).
 */

const VERSION = "v3"
const STATIC_CACHE = `yozora-static-${VERSION}`
// Fetch the physical file: local static servers serve it directly; Cloudflare
// redirects it to /offline. Store under a stable key in either case.
const OFFLINE_URL = "/offline.html"

// Same-origin, immutable, safe to serve from cache forever.
const IMMUTABLE_PREFIX = "/_astro/"

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE)
      // Keep the previous worker active if this version cannot serve offline.
      await cache.add(new Request(OFFLINE_URL, { cache: "reload" }))
      await self.skipWaiting()
    })()
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith("yozora-") && key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      )
      await self.clients.claim()
    })()
  )
})

/** True when the request must never be served from or written to a cache. */
function isOffLimits(url) {
  return (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/sw.js" ||
    url.pathname.startsWith("/_actions/") ||
    url.pathname.startsWith("/sign-in") ||
    url.pathname.startsWith("/sign-up")
  )
}

self.addEventListener("fetch", (event) => {
  const request = event.request

  // Only plain GETs; never touch a POST/action payload.
  if (request.method !== "GET") return

  const url = new URL(request.url)

  // Leave other origins alone (image CDNs, YouTube).
  if (url.origin !== self.location.origin) return
  if (isOffLimits(url)) return

  // Immutable build assets: cache-first.
  if (url.pathname.startsWith(IMMUTABLE_PREFIX)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE)
        const cached = await cache.match(request)
        if (cached) return cached

        try {
          const response = await fetch(request)
          if (response.ok) {
            // Clone before the body is consumed by the caller.
            void cache.put(request, response.clone())
          }
          return response
        } catch {
          // Nothing cached and offline: let the browser show its own error.
          return Response.error()
        }
      })()
    )
    return
  }

  // Navigations: always try the network so per-user pages are never stale and
  // never cached. Offline falls back to a static page.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request)
        } catch {
          const cache = await caches.open(STATIC_CACHE)
          const offline = await cache.match(OFFLINE_URL)
          // Return a fresh, non-redirected document for this navigation, not
          // the precache response whose final URL may be /offline.
          return offline
            ? new Response(offline.body, {
                status: 503,
                headers: {
                  "content-type": "text/html; charset=utf-8",
                  "cache-control": "no-store",
                },
              })
            : new Response("You are offline.", {
                status: 503,
                headers: { "content-type": "text/plain; charset=utf-8" },
              })
        }
      })()
    )
  }
})
