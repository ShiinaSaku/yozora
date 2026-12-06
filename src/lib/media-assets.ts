/**
 * Resolve R2 CDN URLs for pre-encoded static AVIF/WebP artwork.
 *
 * `tools/media-sync` uploads deterministic pre-encoded variants per asset key:
 *  - covers:     `{key}-230.avif`, `{key}-460.avif`, `{key}-230.webp`, `{key}-460.webp`
 *  - banners:    `{key}-1280.avif`, `{key}-1280.webp`
 *  - clearlogos: `{key}-600.avif`, `{key}-600.webp`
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
    resolved.coverMedium = `${base}-230.webp`
    resolved.coverLarge = `${base}-230.webp`
    resolved.coverExtraLarge = `${base}-460.webp`
    resolved.cover = resolved.coverLarge
    resolved.coverAvifSrcSet = `${base}-230.avif 230w, ${base}-460.avif 460w`
    resolved.coverWebpSrcSet = `${base}-230.webp 230w, ${base}-460.webp 460w`
  }

  if (keys.bannerAssetKey) {
    const base = joinCdn(cdnBase, keys.bannerAssetKey)
    resolved.bannerAvif = `${base}-1280.avif`
    resolved.bannerWebp = `${base}-1280.webp`
    resolved.banner = resolved.bannerWebp
  }

  if (keys.clearlogoAssetKey) {
    const base = joinCdn(cdnBase, keys.clearlogoAssetKey)
    resolved.clearlogo = `${base}-600.avif`
    resolved.clearlogoWebp = `${base}-600.webp`
  }

  return resolved
}
