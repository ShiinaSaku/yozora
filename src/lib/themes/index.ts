import { GraphQLClient } from "graphql-request"
import type {
  AnimeTheme,
  AnimeThemeEntry,
  AnimeThemeVideo,
  AnimeThemesResponse,
} from "@/lib/types/anime"
import {
  AnimeThemeCoverageDocument,
  AnimeThemesBatchDocument,
  AnimeThemesDocument,
} from "./operations"
import { pickBestThemeVideo } from "./quality"
import type { ResultOf } from "gql.tada"

const DEFAULT_ANIMETHEMES_ENDPOINT = "https://rs.animethemes.moe/graphql"

function getAnimeThemesEndpoint(): string {
  return process.env.ANIMETHEMES_GRAPHQL_URL || DEFAULT_ANIMETHEMES_ENDPOINT
}

const inFlightThemes = new Map<number, Promise<AnimeThemesResponse>>()
const themesCache = new Map<
  number,
  { data: AnimeThemesResponse; expiresAt: number }
>()
const MAX_THEMES_CACHE_ENTRIES = 500
const THEMES_TTL_MS = 1000 * 60 * 60 * 24 * 30
const THEMES_NEGATIVE_TTL_MS = 1000 * 60 * 60 * 6

const edgeCacheGet = async (key: string) => {
  if (!import.meta.env.SSR) return null
  const { cacheGet } = await import("@/lib/cache")
  return cacheGet(key)
}

const edgeCacheGetStale = async (key: string) => {
  if (!import.meta.env.SSR) return null
  const { cacheGetStale } = await import("@/lib/cache")
  return cacheGetStale<AnimeThemesResponse>(key)
}

const edgeCacheSet = async (
  key: string,
  value: unknown,
  ttlSeconds: number
) => {
  if (!import.meta.env.SSR) return
  const { cacheSet } = await import("@/lib/cache")
  await cacheSet(key, value, ttlSeconds)
}

function cacheThemes(
  animeId: number,
  data: AnimeThemesResponse,
  ttlMs: number
) {
  if (themesCache.size >= MAX_THEMES_CACHE_ENTRIES) {
    const firstKey = themesCache.keys().next().value
    if (firstKey !== undefined) themesCache.delete(firstKey)
  }
  themesCache.set(animeId, { data, expiresAt: Date.now() + ttlMs })
}

/**
 * Picks the highest-resolution stream available for an entry version (preferring
 * creditless `nc` and clean unsubbed video on ties).
 */
function pickBestVideo(videos: GqlVideo[]): GqlVideo | null {
  return pickBestThemeVideo(videos)
}

interface GqlVideo {
  id: number
  link: string
  resolution: number | null
  size: number | null
  tags: string
  nc: boolean
  subbed: boolean
  lyrics: boolean
  overlap: string
  source: string | null
  mimetype: string
  audio: { link: string; mimetype: string; size: number } | null
}

function toThemeVideo(v: GqlVideo): AnimeThemeVideo {
  return {
    id: v.id,
    link: v.link,
    resolution: v.resolution,
    size: v.size,
    tags: v.tags || null,
    nc: v.nc,
    subbed: v.subbed,
    lyrics: v.lyrics,
    source: v.source,
    audio: v.audio
      ? { link: v.audio.link, mimetype: v.audio.mimetype, size: v.audio.size }
      : undefined,
  }
}

/**
 * Normalizes a GraphQL theme into the app-facing shape.
 * Performance-role staff become the artist list; null slots collapse away.
 */
function toTheme(
  theme: NonNullable<
    ResultOf<
      typeof AnimeThemesDocument
    >["filterAnimeByExternalSite"][number]["themes"][number]
  >
): AnimeTheme {
  const entries: AnimeThemeEntry[] = theme.entries.map((entry) => {
    const videoNodes = entry.videos.nodes
    const bestVideo = pickBestVideo(videoNodes)
    const videos = videoNodes.map(toThemeVideo)

    return {
      version: entry.version,
      episodes: entry.episodes || undefined,
      notes: entry.notes || undefined,
      nsfw: entry.nsfw,
      spoiler: entry.spoiler,
      video: bestVideo ? toThemeVideo(bestVideo) : undefined,
      videos,
    }
  })

  const artists = (theme.song?.staff || [])
    .filter((staff) => /performance/i.test(staff.role) || !staff.role)
    .map((staff) => staff.as || staff.artist.name.main)
    .filter((name, index, all) => Boolean(name) && all.indexOf(name) === index)

  return {
    id: theme.id,
    type: theme.type,
    sequence: theme.sequence,
    slug: theme.slug,
    title: theme.song?.title.romaji || theme.song?.title.native || theme.slug,
    artists,
    entries,
  }
}

export async function getAnimeThemes(
  animeId: number
): Promise<AnimeThemesResponse> {
  const cached = themesCache.get(animeId)
  // 15-minute stale grace: expired entries remain usable as a failure
  // fallback so an upstream blip never blanks the theme player.
  if (cached && Date.now() < cached.expiresAt + 1000 * 60 * 15) {
    return cached.data
  }

  if (inFlightThemes.has(animeId)) {
    return inFlightThemes.get(animeId)!
  }

  const cacheKey = `themes:${animeId}`

  const fetchPromise = (async () => {
    // 1. Check edge cache L2
    const edgeHit = (await edgeCacheGet(cacheKey)) as AnimeThemesResponse | null
    if (edgeHit !== null) {
      cacheThemes(animeId, edgeHit, THEMES_TTL_MS)
      return edgeHit
    }

    try {
      const client = new GraphQLClient(getAnimeThemesEndpoint(), {
        headers: {
          accept: "application/json",
          "user-agent": "Yozora/1.0 (https://yozora.moe)",
        },
      })

      const data = await client.request(AnimeThemesDocument, {
        anilistId: animeId,
      })

      const matches = data.filterAnimeByExternalSite
      if (matches.length === 0) {
        // Not in the AnimeThemes archive: negative-cache for 6h.
        const result: AnimeThemesResponse = { animeId, themes: [] }
        cacheThemes(animeId, result, THEMES_NEGATIVE_TTL_MS)
        void edgeCacheSet(
          cacheKey,
          result,
          Math.round(THEMES_NEGATIVE_TTL_MS / 1000)
        )
        return result
      }
      const match = matches[0]

      const result: AnimeThemesResponse = {
        animeId,
        slug: match.title.romaji || match.slug,
        themes: match.themes.map(toTheme),
      }

      cacheThemes(animeId, result, THEMES_TTL_MS)
      void edgeCacheSet(cacheKey, result, Math.round(THEMES_TTL_MS / 1000))

      return result
    } catch (error) {
      // GraphQL/transport errors: don't cache so the next request can retry.
      // Bare HTTP failures from AnimeThemes' Cloudflare edge are treated as a
      // temporary outage rather than an empty archive. Prefer any stale
      // cached entry over blanking the player, then fall back to empty.
      console.warn(
        `[Themes] GraphQL fetch for AniList #${animeId} failed:`,
        error instanceof Error ? error.message : error
      )
      const edgeStale = await edgeCacheGetStale(cacheKey)
      if (edgeStale) {
        cacheThemes(animeId, edgeStale, THEMES_TTL_MS)
        return edgeStale
      }
      return { animeId, themes: [] }
    } finally {
      inFlightThemes.delete(animeId)
    }
  })()

  inFlightThemes.set(animeId, fetchPromise)
  return fetchPromise
}

/**
 * Batch-load themes for multiple AniList anime IDs in a single GraphQL
 * round-trip, filling both isolate cache and L2 edge cache per anime.
 */
export async function getBatchAnimeThemes(
  anilistIds: number[]
): Promise<Map<number, AnimeThemesResponse>> {
  const uniqueIds = [...new Set(anilistIds.filter((id) => id > 0))].slice(0, 24)
  const result = new Map<number, AnimeThemesResponse>()
  if (uniqueIds.length === 0) return result

  const missing: number[] = []
  for (const id of uniqueIds) {
    const cached = themesCache.get(id)
    if (cached && Date.now() < cached.expiresAt + 1000 * 60 * 15) {
      result.set(id, cached.data)
      continue
    }
    const edgeHit = (await edgeCacheGet(
      `themes:${id}`
    )) as AnimeThemesResponse | null
    if (edgeHit !== null) {
      cacheThemes(id, edgeHit, THEMES_TTL_MS)
      result.set(id, edgeHit)
      continue
    }
    missing.push(id)
  }

  if (missing.length === 0) return result

  try {
    const client = new GraphQLClient(getAnimeThemesEndpoint(), {
      headers: {
        accept: "application/json",
        "user-agent": "Yozora/1.0 (https://yozora.moe)",
      },
    })

    const data = await client.request(AnimeThemesBatchDocument, {
      anilistIds: missing,
    })

    for (const match of data.filterAnimeByExternalSite) {
      const anilistId = match.resources.nodes.find(
        (node) => node.site === "ANILIST" && node.externalId
      )?.externalId
      if (!anilistId) continue

      const normalized: AnimeThemesResponse = {
        animeId: anilistId,
        slug: match.title.romaji || match.slug,
        themes: match.themes.map(toTheme),
      }
      cacheThemes(anilistId, normalized, THEMES_TTL_MS)
      void edgeCacheSet(
        `themes:${anilistId}`,
        normalized,
        Math.round(THEMES_TTL_MS / 1000)
      )
      result.set(anilistId, normalized)
    }
  } catch (error) {
    console.warn(
      "[Themes] Batch GraphQL fetch failed:",
      error instanceof Error ? error.message : error
    )
  }

  return result
}

/** Confirm which sitemap candidates have songs in one lightweight batch. */
export async function getAnimeThemeCoverage(
  ids: number[]
): Promise<Set<number>> {
  const covered = new Set<number>()
  if (!ids.length) return covered
  const client = new GraphQLClient(getAnimeThemesEndpoint())
  const data = await client.request(AnimeThemeCoverageDocument, {
    anilistIds: ids,
  })
  for (const anime of data.filterAnimeByExternalSite) {
    if (!anime.themes.length) continue
    for (const resource of anime.resources.nodes) {
      if (resource.site === "ANILIST" && resource.externalId)
        covered.add(resource.externalId)
    }
  }
  return covered
}
