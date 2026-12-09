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
const OG_IMAGE_PATH = "/og-image.jpg?v=rem"

export const OG_IMAGE_ALT =
  "Yozora — Anime after dark. Fan illustration of Rem from Re:ZERO -Starting Life in Another World- beside a moonlit window."

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) {
    return path
  }
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export const PAGE_RIGHTS_URL = absoluteUrl(
  "/terms#5-third-party-data-and-attribution"
)
export const SOFTWARE_LICENSE_URL = "https://opensource.org/licenses/MIT"

export function canonicalLinks(path: string) {
  return [
    { rel: "canonical", href: absoluteUrl(path) },
    { rel: "license", href: PAGE_RIGHTS_URL },
  ]
}

export function openGraphImageUrl() {
  return absoluteUrl(OG_IMAGE_PATH)
}

function lastUrlFromSrcSet(srcSet?: string): string | undefined {
  if (!srcSet) return undefined
  const last = srcSet.split(",").at(-1)?.trim()
  return last ? last.split(/\s+/)[0] : undefined
}

export function imagePreloadLink(options: {
  src?: string
  srcSet?: string
  avifSrcSet?: string
  avifHref?: string
  sizes?: string
  media?: string
  fetchpriority?: string
}) {
  const priority = options.fetchpriority ?? "high"
  const mediaAttr = options.media ? { media: options.media } : {}

  if (options.avifSrcSet) {
    const href = lastUrlFromSrcSet(options.avifSrcSet) || options.src
    if (!href) return null
    return {
      rel: "preload",
      as: "image",
      href,
      type: "image/avif",
      imagesrcset: options.avifSrcSet,
      ...(options.sizes ? { imagesizes: options.sizes } : {}),
      ...mediaAttr,
      fetchpriority: priority,
    }
  }

  if (options.avifHref) {
    return {
      rel: "preload",
      as: "image",
      href: options.avifHref,
      type: "image/avif",
      ...mediaAttr,
      fetchpriority: priority,
    }
  }

  if (!options.src) return null
  return {
    rel: "preload",
    as: "image",
    href: options.src,
    ...(options.srcSet
      ? {
          imagesrcset: options.srcSet,
          ...(options.sizes ? { imagesizes: options.sizes } : {}),
        }
      : {}),
    ...mediaAttr,
    fetchpriority: priority,
  }
}
