/**
 * Unified Anime Catalog Provider Interface (Neon Postgres + R2 Mirror First)
 *
 * Uses the Neon `media` mirror for home collections, seasonal archives,
 * search, and airing schedules. Detail requests use the full
 * AniList record (including cast and external links), with mirrored assets
 * and outage fallback handled by the detail provider.
 */

import {
  catalogCollections,
  getAiringSchedule as fetchUpstreamAiringSchedule,
  getAnimeCollection as fetchUpstreamAnimeCollection,
  getAnimeDetail,
  getCharacterDetail,
  getMultipleAnime,
  getSeasonArchive as fetchUpstreamSeasonArchive,
  searchAnime as fetchUpstreamSearchAnime,
  type CatalogCollection,
} from "@/lib/anilist"
import {
  getAiringScheduleFromMirror,
  getMediaCollectionFromMirror,
  getSeasonArchiveFromMirror,
  searchMediaMirror,
} from "@/lib/server/media-mirror"
import type { AiringScheduleItem, Anime } from "@/lib/types/anime"

export async function getAnimeCollection(
  collection: CatalogCollection
): Promise<Anime[]> {
  if (import.meta.env?.SSR) {
    const mirrored = await getMediaCollectionFromMirror(collection, 20)
    if (mirrored.length >= 8) {
      return mirrored
    }
  }
  return fetchUpstreamAnimeCollection(collection)
}

export async function searchAnime(query: string): Promise<Anime[]> {
  if (import.meta.env?.SSR) {
    const mirrored = await searchMediaMirror(query, 25)
    if (mirrored.length >= 3) {
      return mirrored
    }
  }
  return fetchUpstreamSearchAnime(query)
}

export async function getAiringSchedule(
  limit = 12
): Promise<AiringScheduleItem[]> {
  if (import.meta.env?.SSR) {
    const mirrored = await getAiringScheduleFromMirror(limit)
    if (mirrored.length >= 4) {
      return mirrored
    }
  }
  return fetchUpstreamAiringSchedule(limit)
}

export async function getSeasonArchive(
  season: "WINTER" | "SPRING" | "SUMMER" | "FALL",
  year: number
): Promise<Anime[]> {
  if (import.meta.env?.SSR) {
    const mirrored = await getSeasonArchiveFromMirror(season, year, 100)
    if (mirrored.length >= 6) {
      return mirrored
    }
  }
  return fetchUpstreamSeasonArchive(season, year)
}

export {
  catalogCollections,
  getAnimeDetail,
  getCharacterDetail,
  getMultipleAnime,
}
