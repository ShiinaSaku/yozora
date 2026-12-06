import { mkdir, readFile, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { MediaCandidate } from "./neon"

export interface ResolvedArtwork {
  coverUrl: string
  bannerUrl: string
  clearlogoUrl: string
  source: string
}

interface FribbEntry {
  anilist_id?: number
  mal_id?: number
  themoviedb_id?: number
  type?: string
}

export interface TMDBImage {
  file_path: string
  iso_639_1: string | null
  vote_average: number
  width?: number
}

interface TMDBImagesResponse {
  posters?: TMDBImage[]
  backdrops?: TMDBImage[]
  logos?: TMDBImage[]
}

const FRIBB_CACHE_TTL_MS = 24 * 60 * 60 * 1000

export function pickTMDBImage(
  images: TMDBImage[],
  preferTextless: boolean
): string {
  if (images.length === 0) return ""

  const langScore = (lang: string | null | undefined): number => {
    const normalized = lang ?? ""
    if (preferTextless) {
      if (normalized === "") return 3
      if (normalized === "en") return 2
      if (normalized === "ja") return 1
      return 0
    }
    if (normalized === "en") return 3
    if (normalized === "ja") return 2
    if (normalized === "") return 1
    return 0
  }

  const ranked = [...images].sort((a, b) => {
    const diff = langScore(b.iso_639_1) - langScore(a.iso_639_1)
    if (diff !== 0) return diff
    return (b.vote_average ?? 0) - (a.vote_average ?? 0)
  })

  return ranked[0]?.file_path ?? ""
}

export class ArtworkResolver {
  private readonly tmdbApiKey: string
  private readonly cacheDir: string
  private fribbPromise: Promise<void> | null = null
  private byAnilist = new Map<number, FribbEntry>()
  private byMal = new Map<number, FribbEntry>()

  constructor(tmdbApiKey: string, cacheDir: string) {
    this.tmdbApiKey = tmdbApiKey.trim()
    this.cacheDir = cacheDir
  }

  private async loadFribbIndex(): Promise<void> {
    if (this.fribbPromise) return this.fribbPromise

    this.fribbPromise = (async () => {
      const cacheFile = join(this.cacheDir, "anime-list-mini.json")
      let rawText: string | null = null

      try {
        const info = await stat(cacheFile)
        if (Date.now() - info.mtimeMs < FRIBB_CACHE_TTL_MS) {
          rawText = await readFile(cacheFile, "utf8")
        }
      } catch {
        // Cache miss
      }

      if (!rawText) {
        try {
          const response = await fetch(
            "https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-mini.json",
            {
              headers: {
                "User-Agent": "YozoraMediaSync/2.0 (+https://yozora.moe)",
              },
              signal: AbortSignal.timeout(15_000),
            }
          )
          if (response.ok) {
            rawText = await response.text()
            if (rawText && this.cacheDir) {
              await mkdir(this.cacheDir, { recursive: true })
              await writeFile(cacheFile, rawText, "utf8")
            }
          }
        } catch {
          // Best-effort lookup
        }
      }

      if (!rawText) return

      try {
        const entries = JSON.parse(rawText) as FribbEntry[]
        for (const entry of entries) {
          if (!entry.themoviedb_id || entry.themoviedb_id <= 0) continue
          if (entry.anilist_id && entry.anilist_id > 0) {
            this.byAnilist.set(entry.anilist_id, entry)
          }
          if (entry.mal_id && entry.mal_id > 0) {
            this.byMal.set(entry.mal_id, entry)
          }
        }
      } catch {
        // Ignore malformed index
      }
    })()

    return this.fribbPromise
  }

  async resolve(item: MediaCandidate): Promise<ResolvedArtwork> {
    const out: ResolvedArtwork = {
      coverUrl: "",
      bannerUrl: "",
      clearlogoUrl: "",
      source: "",
    }

    if (this.tmdbApiKey) {
      let tmdbId = item.tmdbId
      let isMovie = item.mediaType.toUpperCase() === "MOVIE"
      if (!tmdbId) {
        await this.loadFribbIndex()
        const entry =
          this.byAnilist.get(item.anilistId) ?? this.byMal.get(item.malId)
        if (entry?.themoviedb_id && entry.themoviedb_id > 0) {
          tmdbId = String(entry.themoviedb_id)
          isMovie = (entry.type ?? "").toUpperCase() === "MOVIE"
        }
      }
      if (tmdbId) {
        try {
          const tmdb = await this.fetchTMDB(tmdbId, isMovie)
          if (tmdb.coverUrl) {
            out.coverUrl = tmdb.coverUrl
            out.source = "tmdb"
          }
          if (tmdb.bannerUrl) out.bannerUrl = tmdb.bannerUrl
          if (tmdb.clearlogoUrl) out.clearlogoUrl = tmdb.clearlogoUrl
        } catch {
          // Fall through to Kitsu/Jikan/AniList
        }
      }
    }

    if ((!out.coverUrl || !out.bannerUrl) && item.kitsuId) {
      try {
        const kitsu = await this.fetchKitsu(item.kitsuId)
        if (!out.coverUrl && kitsu.coverUrl) {
          out.coverUrl = kitsu.coverUrl
          out.source = "kitsu"
        }
        if (!out.bannerUrl && kitsu.bannerUrl) {
          out.bannerUrl = kitsu.bannerUrl
        }
      } catch {
        // Fall through
      }
    }

    if (!out.coverUrl && item.malId > 0) {
      try {
        const jikanCover = await this.fetchJikanCover(item.malId)
        if (jikanCover) {
          out.coverUrl = jikanCover
          out.source = "mal"
        }
      } catch {
        // Fall through
      }
    }

    if (!out.coverUrl && item.existingCover) {
      out.coverUrl = item.existingCover
      out.source = item.existingCover.includes("myanimelist.net")
        ? "mal"
        : "anilist"
    }
    if (!out.bannerUrl && item.existingBanner) {
      out.bannerUrl = item.existingBanner
    }

    return out
  }

  private async fetchTMDB(
    tmdbId: string,
    isMovie: boolean
  ): Promise<{ coverUrl: string; bannerUrl: string; clearlogoUrl: string }> {
    const kind = isMovie ? "movie" : "tv"
    const endpoint = `https://api.themoviedb.org/3/${kind}/${tmdbId}/images?api_key=${this.tmdbApiKey}&include_image_language=en,ja,null`
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      throw new Error(`tmdb status ${response.status}`)
    }
    const parsed = (await response.json()) as TMDBImagesResponse
    const posterPath = pickTMDBImage(parsed.posters ?? [], false)
    const bannerPath = pickTMDBImage(parsed.backdrops ?? [], true)
    const logoPath = pickTMDBImage(parsed.logos ?? [], false)

    return {
      coverUrl: posterPath
        ? `https://image.tmdb.org/t/p/w780${posterPath}`
        : "",
      bannerUrl: bannerPath
        ? `https://image.tmdb.org/t/p/w1280${bannerPath}`
        : "",
      clearlogoUrl:
        logoPath && logoPath.toLowerCase().endsWith(".png")
          ? `https://image.tmdb.org/t/p/original${logoPath}`
          : "",
    }
  }

  private async fetchKitsu(
    kitsuId: string
  ): Promise<{ coverUrl: string; bannerUrl: string }> {
    const response = await fetch(`https://kitsu.io/api/edge/anime/${kitsuId}`, {
      headers: {
        Accept: "application/vnd.api+json",
        "User-Agent": "YozoraMediaSync/2.0 (+https://yozora.moe)",
      },
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      throw new Error(`kitsu status ${response.status}`)
    }
    const payload = (await response.json()) as {
      data?: {
        attributes?: {
          posterImage?: Record<string, string>
          coverImage?: Record<string, string>
        }
      }
    }
    const posterImage = payload.data?.attributes?.posterImage ?? {}
    const coverImage = payload.data?.attributes?.coverImage ?? {}

    const coverUrl =
      posterImage.original?.trim() ||
      posterImage.large?.trim() ||
      posterImage.medium?.trim() ||
      ""
    const bannerUrl =
      coverImage.original?.trim() || coverImage.large?.trim() || ""

    return { coverUrl, bannerUrl }
  }

  private async fetchJikanCover(malId: number): Promise<string> {
    const response = await fetch(`https://api.jikan.moe/v4/anime/${malId}`, {
      headers: { "User-Agent": "YozoraMediaSync/2.0 (+https://yozora.moe)" },
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      throw new Error(`jikan status ${response.status}`)
    }
    const payload = (await response.json()) as {
      data?: {
        images?: {
          webp?: {
            large_image_url?: string
            image_url?: string
          }
        }
      }
    }
    return (
      payload.data?.images?.webp?.large_image_url ||
      payload.data?.images?.webp?.image_url ||
      ""
    )
  }
}
