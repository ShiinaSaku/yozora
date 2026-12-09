/**
 * Resolve R2 CDN URLs for pre-encoded static AVIF/WebP artwork.
 *
 * `tools/media-sync` uploads deterministic content-addressed variants per key:
 *  - Modern keys encode exact non-upscaled widths in a `~` suffix:
 *      `c/21/hash~400.800.1200` -> `-400.avif/webp`, `-800.avif/webp`, `-1200.avif/webp`
 *      `b/21/hash~1280.1920`    -> `-1280.avif/webp`, `-1920.avif/webp`
 *      `l/21/hash~800`          -> `-800.avif/webp`
 *  - Legacy keys without `~` fall back cleanly to `[230, 460]`, `[1280]`, `[600]`.
 */
export function getMediaCdnBaseUrl(): string | null {
  const raw =
    (typeof import.meta !== "undefined" &&
      import.meta.env?.PUBLIC_MEDIA_CDN_URL) ||
    (typeof process !== "undefined"
      ? process.env.MEDIA_CDN_URL || process.env.PUBLIC_MEDIA_CDN_URL
      : undefined)

  const trimmed = raw?.trim().replace(/\/+$/, "")
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString().replace(/\/+$/, "")
      : null
  } catch {
    return null
  }
}

function joinCdn(cdnBase: string, key: string): string {
  const cleanKey = key.replace(/^\/+/, "")
  return `${cdnBase}/${cleanKey}`
}

function parseWidthsFromKey(
  key: string,
  fallbackWidths: readonly number[]
): number[] {
  const tilde = key.lastIndexOf("~")
  if (tilde === -1) return [...fallbackWidths]
  const parsed = key
    .slice(tilde + 1)
    .split(".")
    .map((part) => Number(part))
    .filter((w) => Number.isFinite(w) && w > 0)
    .sort((a, b) => a - b)
  return parsed.length > 0 ? parsed : [...fallbackWidths]
}

export interface ResolvedMediaAssets {
  cover?: string
  coverMedium?: string
  coverLarge?: string
  coverExtraLarge?: string
  coverAvifSrcSet?: string
  coverWebpSrcSet?: string
  banner?: string
  bannerAvif?: string
  bannerWebp?: string
  bannerAvifSrcSet?: string
  bannerWebpSrcSet?: string
  clearlogo?: string
  clearlogoWebp?: string
}

export function resolveMirroredAssets(keys: {
  coverAssetKey?: string | null
  bannerAssetKey?: string | null
  clearlogoAssetKey?: string | null
}): ResolvedMediaAssets {
  const cdnBase = getMediaCdnBaseUrl()
  if (!cdnBase) return {}

  const resolved: ResolvedMediaAssets = {}

  if (keys.coverAssetKey) {
    const base = joinCdn(cdnBase, keys.coverAssetKey)
    const widths = parseWidthsFromKey(keys.coverAssetKey, [230, 460])
    const smallest = widths[0] ?? 400
    const largest = widths[widths.length - 1] ?? smallest
    // Prefer an ~800w master as default `coverLarge` on modern keys instead of
    // blurry thumbnails, falling back to largest available width.
    const preferredLarge =
      widths.find((w) => w >= 600 && w <= 960) ??
      (keys.coverAssetKey.includes("~") ? largest : smallest)

    resolved.coverMedium = `${base}-${smallest}.webp`
    resolved.coverLarge = `${base}-${preferredLarge}.webp`
    resolved.coverExtraLarge = `${base}-${largest}.webp`
    resolved.cover = resolved.coverLarge
    resolved.coverAvifSrcSet = widths
      .map((w) => `${base}-${w}.avif ${w}w`)
      .join(", ")
    resolved.coverWebpSrcSet = widths
      .map((w) => `${base}-${w}.webp ${w}w`)
      .join(", ")
  }

  if (keys.bannerAssetKey) {
    const base = joinCdn(cdnBase, keys.bannerAssetKey)
    const widths = parseWidthsFromKey(keys.bannerAssetKey, [1280])
    const largest = widths[widths.length - 1] ?? 1280

    resolved.bannerAvif = `${base}-${largest}.avif`
    resolved.bannerWebp = `${base}-${largest}.webp`
    resolved.banner = resolved.bannerWebp
    if (widths.length > 1) {
      resolved.bannerAvifSrcSet = widths
        .map((w) => `${base}-${w}.avif ${w}w`)
        .join(", ")
      resolved.bannerWebpSrcSet = widths
        .map((w) => `${base}-${w}.webp ${w}w`)
        .join(", ")
    }
  }

  if (keys.clearlogoAssetKey) {
    const base = joinCdn(cdnBase, keys.clearlogoAssetKey)
    const widths = parseWidthsFromKey(keys.clearlogoAssetKey, [600])
    const largest = widths[widths.length - 1] ?? 600
    resolved.clearlogo = `${base}-${largest}.avif`
    resolved.clearlogoWebp = `${base}-${largest}.webp`
  }

  return resolved
}

export const ANIME_CARD_SIZES =
  "(min-width: 1280px) 192px, (min-width: 1024px) 15vw, (min-width: 768px) 22vw, (min-width: 640px) 30vw, 46vw"

export const SPOTLIGHT_POSTER_SIZES =
  "(min-width: 1024px) 288px, (min-width: 768px) 224px, (min-width: 640px) 176px, 144px"

export const DETAIL_COVER_SIZES = "(max-width: 639px) 176px, 240px"

export const DETAIL_BANNER_SIZES = "100vw"

/**
 * Derive fallback `<img srcset>` only when an anime still uses pre-sized
 * legacy external URLs; mirrored R2 assets supply exact descriptors in
 * `coverAvifSrcSet` and `coverWebpSrcSet`.
 */
export function buildFallbackCoverSrcSet(anime: {
  coverAvifSrcSet?: string
  coverWebpSrcSet?: string
  coverMedium?: string
  coverLarge?: string
  coverExtraLarge?: string
}): string | undefined {
  if (anime.coverWebpSrcSet) return anime.coverWebpSrcSet
  if (anime.coverAvifSrcSet) return undefined
  const candidates = [
    anime.coverMedium && `${anime.coverMedium} 100w`,
    anime.coverLarge && `${anime.coverLarge} 230w`,
    anime.coverExtraLarge && `${anime.coverExtraLarge} 460w`,
  ].filter((entry): entry is string => Boolean(entry))
  return candidates.length > 1 ? candidates.join(", ") : undefined
}
