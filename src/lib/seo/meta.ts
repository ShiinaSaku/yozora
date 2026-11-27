const rawSiteUrl = import.meta.env.PUBLIC_APP_URL || "https://yozora.moe"
const sanitizedSiteUrl = rawSiteUrl.includes("hikari.shiina.xyz")
  ? "https://yozora.moe"
  : rawSiteUrl

export const SITE_URL = sanitizedSiteUrl.replace(/\/$/, "")

/**
 * One hand-made social card for the whole site.
 *
 * A single branded image keeps link previews consistent (and cacheable), rather
 * than generating a per-route card at request time.
 */
const OG_IMAGE_PATH = "/og-image.jpg"

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) {
    return path
  }
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export function canonicalLinks(path: string) {
  return [{ rel: "canonical", href: absoluteUrl(path) }]
}

export function openGraphImageUrl() {
  return absoluteUrl(OG_IMAGE_PATH)
}
