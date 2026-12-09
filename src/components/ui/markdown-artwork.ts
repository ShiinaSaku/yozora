import { getMediaCdnBaseUrl } from "@/lib/media-assets"
import type { Anime } from "@/lib/types/anime"

const YOZORA_MEDIA_ORIGIN = "https://media.yozora.moe"
const CATALOG_IMAGE_ORIGINS = new Set([
  YOZORA_MEDIA_ORIGIN,
  "https://s4.anilist.co",
  "https://cdn.myanimelist.net",
])

export type ArtworkKind = "cover" | "banner"

type CatalogArtwork = Pick<
  Anime,
  | "cover"
  | "coverLarge"
  | "coverExtraLarge"
  | "coverMedium"
  | "banner"
  | "bannerWebp"
  | "bannerAvif"
>

export function getCatalogArtwork(anime: CatalogArtwork) {
  const cdnBase = getMediaCdnBaseUrl()
  const cdnOrigin = cdnBase ? new URL(cdnBase).origin : undefined

  function publicImageUrl(value?: string) {
    if (!value) return undefined
    try {
      const url = new URL(value)
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        (!CATALOG_IMAGE_ORIGINS.has(url.origin) && url.origin !== cdnOrigin) ||
        !/\.(?:avif|webp|jpe?g|png|gif)$/i.test(url.pathname)
      ) {
        return undefined
      }
      return url.href
    } catch {
      return undefined
    }
  }

  return {
    cover: [
      anime.coverLarge,
      anime.cover,
      anime.coverExtraLarge,
      anime.coverMedium,
    ]
      .map(publicImageUrl)
      .find(Boolean),
    banner: [anime.bannerWebp, anime.banner, anime.bannerAvif]
      .map(publicImageUrl)
      .find(Boolean),
  }
}

export function createArtworkMarkdown(
  title: string,
  kind: ArtworkKind,
  url: string
) {
  // Keep the label plain text. Comark keeps Markdown escapes in image alt text.
  const label = title
    .replace(/\s+/g, " ")
    .trim()
    .replaceAll("[", "(")
    .replaceAll("]", ")")
    .replaceAll("\\", "/")
  const alt = `${kind === "cover" ? "Cover" : "Banner"} artwork for ${label || "anime"}`
  const destination = url.replaceAll("(", "%28").replaceAll(")", "%29")
  return `![${alt}](${destination})`
}

export function insertArtworkMarkdown(
  source: string,
  markdown: string,
  start: number,
  end: number,
  maxLength?: number
) {
  const before = source.slice(0, start)
  const after = source.slice(end)
  // Leave blank-line boundaries so the image isn't accidentally joined to prose.
  const prefix =
    !before || before.endsWith("\n\n")
      ? ""
      : before.endsWith("\n")
        ? "\n"
        : "\n\n"
  const suffix =
    !after || after.startsWith("\n\n")
      ? ""
      : after.startsWith("\n")
        ? "\n"
        : "\n\n"
  const value = before + prefix + markdown + suffix + after
  if (maxLength !== undefined && value.length > maxLength) return null
  return { value, cursor: before.length + prefix.length + markdown.length }
}
