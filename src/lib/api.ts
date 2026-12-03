/**
 * Tiny typed fetch layer for Svelte islands.
 *
 * Reads go through the JSON API endpoints under src/pages/api/; writes go
 * through `actions` from "astro:actions" directly. Islands own their
 * fetch/state effects, so there is no client-side data-fetching library.
 */
import type { AnimeEntry, UserProfile } from "@/lib/db/schema"
import type { CollectionWithEntries } from "@/lib/server/collections"
import type { EpisodeRecord } from "@/lib/server/episodes"
import type { Anime } from "@/lib/types/anime"

interface UserStats {
  totalEntries: number
  totalEpisodes: number
  meanScore: number | null
  daysWatched: number
  completedCount: number
  watchingCount: number
}

export const SHELF_PAGE_SIZE = 48

export interface ShelfEntry {
  id: string
  anilistId: number
  status: AnimeEntry["status"]
  progress: number
  totalEpisodes: number | null
  score: number | null
}

export interface PublicProfileData {
  profile: UserProfile
  stats: UserStats
  entries: ShelfEntry[]
  anime: Anime[]
  /** Non-private collections, already filtered server-side. */
  collections: CollectionWithEntries[]
}

export interface LibraryData {
  entries: ShelfEntry[]
  anime: Anime[]
  collections: CollectionWithEntries[]
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`)
  }
  return (await response.json()) as T
}

/** Instant catalog search. Empty results for short queries. */
export const searchCatalog = (query: string, signal?: AbortSignal) =>
  fetchJson<Anime[]>(
    `/api/search?q=${encodeURIComponent(query.trim().slice(0, 100))}`,
    signal
  )

/** Live trending collection for the Cmd+K dialog. */
export const fetchTrending = (signal?: AbortSignal) =>
  fetchJson<Anime[]>("/api/trending", signal)

/** Batch catalog lookup by AniList IDs. */
export const fetchBatchAnime = (ids: number[], signal?: AbortSignal) =>
  ids.length > 0
    ? fetchJson<Anime[]>(`/api/batch-anime?ids=${ids.join(",")}`, signal)
    : Promise.resolve([] as Anime[])

/** The authenticated user's library (entries + matching catalog rows). */
export const fetchMyLibrary = (signal?: AbortSignal) =>
  fetchJson<LibraryData>("/api/library", signal)

/** The authenticated user's profile (null when none exists yet). */
export const fetchMyProfile = (signal?: AbortSignal) =>
  fetchJson<UserProfile | null>("/api/profile/me", signal)

/** A public profile page payload. */
export const fetchPublicProfile = (handle: string, signal?: AbortSignal) =>
  fetchJson<PublicProfileData>(
    `/api/profile/${encodeURIComponent(handle.toLowerCase())}`,
    signal
  )

/** The authenticated user's library entry for one anime (or null). */
export const fetchEntry = (anilistId: number, signal?: AbortSignal) =>
  fetchJson<AnimeEntry | null>(`/api/entries/${anilistId}`, signal)

/**
 * Per-episode watch state for one anime. `limit` is the catalog episode count,
 * so the grid knows how far to render.
 */
export const fetchEpisodeProgress = (
  anilistId: number,
  limit: number,
  signal?: AbortSignal
) =>
  fetchJson<EpisodeRecord[]>(
    `/api/episodes/${anilistId}?limit=${Math.max(0, Math.trunc(limit))}`,
    signal
  )
