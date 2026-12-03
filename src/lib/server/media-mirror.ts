import { inArray, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { media, mediaXref, type NewMediaRecord } from "@/lib/db/schema"
import { fetchAniListMediaBatch } from "@/lib/anilist"
import type { Anime } from "@/lib/types/anime"

const FALLBACK_COVER = "https://placehold.co/600x850/171622/F8F7FC?text=Yozora"
const QUERY_CHUNK_SIZE = 500

function formatTagLabel(tag: string): string {
  return tag.replace(/\b[a-z]/g, (char) => char.toUpperCase())
}

/**
 * Resolve anime cards from the local Postgres `media` mirror.
 *
 * Serves bulk lookups (profiles, user libraries) in 1-2 SQL round trips
 * instead of firing hundreds of individual edge-cache lookups and AniList
 * queries that blow past Cloudflare Workers' subrequest limit.
 */
export async function getMediaMirrorByAnilistIds(
  ids: number[]
): Promise<Map<number, Anime>> {
  const resolved = new Map<number, Anime>()
  if (ids.length === 0) return resolved

  try {
    for (let i = 0; i < ids.length; i += QUERY_CHUNK_SIZE) {
      const slice = ids.slice(i, i + QUERY_CHUNK_SIZE)
      const rows = await db
        .select({
          anilistId: media.anilistId,
          malId: media.malId,
          titleDefault: media.titleDefault,
          titleRomaji: media.titleRomaji,
          titleEnglish: media.titleEnglish,
          titleNative: media.titleNative,
          format: media.format,
          status: media.status,
          episodes: media.episodes,
          durationSeconds: media.durationSeconds,
          seasonYear: media.seasonYear,
          startYear: media.startYear,
          averageScore: media.averageScore,
          communityScore: media.communityScore,
          popularity: media.popularity,
          favourites: media.favourites,
          coverMedium: media.coverMedium,
          coverLarge: media.coverLarge,
          coverExtraLarge: media.coverExtraLarge,
          coverColor: media.coverColor,
          bannerImage: media.bannerImage,
          thumbnail: media.thumbnail,
          trailerId: media.trailerId,
          trailerSite: media.trailerSite,
          trailerThumbnail: media.trailerThumbnail,
          genres: media.genres,
          tags: media.tags,
          studios: media.studios,
          nextAiringEpisode: media.nextAiringEpisode,
          nextAiringAt: media.nextAiringAt,
          nextAiringUntil: media.nextAiringUntil,
        })
        .from(media)
        .where(inArray(media.anilistId, slice))

      for (const row of rows) {
        if (!row.anilistId) continue

        const english = row.titleEnglish || undefined
        const romaji = row.titleRomaji || undefined
        const native = row.titleNative || undefined
        const title =
          english || row.titleDefault || romaji || native || "Untitled"
        const subtitle = english
          ? romaji || native
          : romaji && native
            ? native
            : undefined

        const rawTags =
          row.genres && row.genres.length > 0
            ? row.genres
            : (row.tags ?? []).map(formatTagLabel)

        const scoreRaw = row.averageScore ?? row.communityScore ?? 0

        const candidate: Anime = {
          id: row.anilistId,
          idMal: row.malId || undefined,
          title,
          subtitle,
          cover:
            row.coverLarge ||
            row.coverExtraLarge ||
            row.coverMedium ||
            row.thumbnail ||
            FALLBACK_COVER,
          coverMedium: row.coverMedium || row.thumbnail || undefined,
          coverLarge: row.coverLarge || undefined,
          coverExtraLarge: row.coverExtraLarge || undefined,
          banner: row.bannerImage || undefined,
          accent: row.coverColor || "#8b7cb8",
          score: Number((scoreRaw / 10).toFixed(1)),
          year: row.seasonYear || row.startYear || new Date().getUTCFullYear(),
          format: row.format || "TV",
          status: row.status || undefined,
          episodes: row.episodes || undefined,
          duration: row.durationSeconds
            ? Math.round(row.durationSeconds / 60)
            : undefined,
          popularity: row.popularity || undefined,
          favourites: row.favourites || undefined,
          tags: rawTags.slice(0, 3),
          titles:
            romaji || english || native
              ? { romaji, english, native }
              : undefined,
          trailer:
            row.trailerId && row.trailerSite
              ? {
                  id: row.trailerId,
                  site: row.trailerSite,
                  thumbnail: row.trailerThumbnail || undefined,
                }
              : undefined,
          studios:
            row.studios && row.studios.length > 0
              ? row.studios.slice(0, 3)
              : undefined,
          nextAiring:
            row.nextAiringEpisode && row.nextAiringAt
              ? {
                  episode: row.nextAiringEpisode,
                  airingAt: row.nextAiringAt,
                  timeUntilAiring: row.nextAiringUntil ?? 0,
                }
              : undefined,
        }

        // Prefer a richer row (e.g. one with a banner or AniList-native cover)
        // if multiple mirror rows point at the same AniList id.
        const existing = resolved.get(row.anilistId)
        if (!existing || (!existing.banner && candidate.banner)) {
          resolved.set(row.anilistId, candidate)
        }
      }
    }
  } catch (error) {
    console.warn(
      "[MediaMirror] Postgres batch lookup failed, falling back upstream:",
      error instanceof Error ? error.message : error
    )
  }

  return resolved
}

const ANILIST_BATCH_SIZE = 50

function coalesceExcluded(column: string) {
  return sql.raw(`coalesce(excluded.${column}, media.${column})`)
}

function toMediaRecord(
  anime: Anime,
  existing: { sourceKey: string; sourcePrimary: string } | undefined,
  now: Date
): NewMediaRecord {
  const romaji = anime.titles?.romaji ?? null
  const english = anime.titles?.english ?? null
  const native = anime.titles?.native ?? null

  return {
    sourceKey: existing?.sourceKey ?? `anilist:${anime.id}`,
    sourcePrimary: existing?.sourcePrimary ?? "anilist",
    anilistId: anime.id,
    malId: anime.idMal ?? null,
    titleDefault: romaji || english || native || anime.title,
    titleRomaji: romaji,
    titleEnglish: english,
    titleNative: native,
    format: anime.format || null,
    status: anime.status ?? null,
    episodes: anime.episodes ?? null,
    durationSeconds: anime.duration ? anime.duration * 60 : null,
    seasonYear: anime.year || null,
    startYear: anime.year || null,
    averageScore: anime.score > 0 ? Math.round(anime.score * 10) : null,
    popularity: anime.popularity ?? null,
    favourites: anime.favourites ?? null,
    coverMedium: anime.coverMedium ?? null,
    coverLarge: anime.coverLarge ?? null,
    coverExtraLarge: anime.coverExtraLarge ?? null,
    coverColor: anime.accent || null,
    bannerImage: anime.banner ?? null,
    trailerId: anime.trailer?.id ?? null,
    trailerSite: anime.trailer?.site ?? null,
    trailerThumbnail: anime.trailer?.thumbnail ?? null,
    genres: anime.tags.length > 0 ? anime.tags : null,
    studios: anime.studios && anime.studios.length > 0 ? anime.studios : null,
    description: anime.description ?? null,
    nextAiringEpisode: anime.nextAiring?.episode ?? null,
    nextAiringAt: anime.nextAiring?.airingAt ?? null,
    nextAiringUntil: anime.nextAiring?.timeUntilAiring ?? null,
    anilistSyncedAt: now,
    updatedAt: now,
  }
}

/**
 * Upsert AniList-fetched metadata onto existing `media` rows (or insert missing
 * ones) without wiping AODB-sourced columns such as synonyms, tags, or
 * producers. Reuses any existing row's `sourceKey` for that `anilistId` so rows
 * ingested under another primary provider never create duplicate `anilistId` entries.
 */
export async function upsertAniListMediaBatch(items: Anime[]): Promise<number> {
  if (items.length === 0) return 0

  const deduped = Array.from(
    new Map(items.map((item) => [item.id, item])).values()
  )
  const ids = deduped.map((item) => item.id)

  const existingRows = (await db
    .select({
      anilistId: media.anilistId,
      sourceKey: media.sourceKey,
      sourcePrimary: media.sourcePrimary,
    })
    .from(media)
    .where(inArray(media.anilistId, ids))) as Array<{
    anilistId: number | null
    sourceKey: string
    sourcePrimary: string
  }>

  const existingByAnilist = new Map<
    number,
    { sourceKey: string; sourcePrimary: string }
  >()
  for (const row of existingRows) {
    if (row.anilistId) {
      existingByAnilist.set(row.anilistId, {
        sourceKey: row.sourceKey,
        sourcePrimary: row.sourcePrimary,
      })
    }
  }

  const now = new Date()
  const rows = deduped.map((anime) =>
    toMediaRecord(anime, existingByAnilist.get(anime.id), now)
  )

  const inserted = (await db
    .insert(media)
    .values(rows)
    .onConflictDoUpdate({
      target: media.sourceKey,
      set: {
        anilistId: sql.raw("excluded.anilist_id"),
        malId: coalesceExcluded("mal_id"),
        titleDefault: sql.raw("excluded.title_default"),
        titleRomaji: coalesceExcluded("title_romaji"),
        titleEnglish: coalesceExcluded("title_english"),
        titleNative: coalesceExcluded("title_native"),
        format: coalesceExcluded("format"),
        status: coalesceExcluded("status"),
        episodes: coalesceExcluded("episodes"),
        durationSeconds: coalesceExcluded("duration_seconds"),
        seasonYear: coalesceExcluded("season_year"),
        startYear: coalesceExcluded("start_year"),
        averageScore: coalesceExcluded("average_score"),
        popularity: coalesceExcluded("popularity"),
        favourites: coalesceExcluded("favourites"),
        coverMedium: coalesceExcluded("cover_medium"),
        coverLarge: coalesceExcluded("cover_large"),
        coverExtraLarge: coalesceExcluded("cover_extra_large"),
        coverColor: coalesceExcluded("cover_color"),
        bannerImage: coalesceExcluded("banner_image"),
        trailerId: coalesceExcluded("trailer_id"),
        trailerSite: coalesceExcluded("trailer_site"),
        trailerThumbnail: coalesceExcluded("trailer_thumbnail"),
        genres: coalesceExcluded("genres"),
        studios: coalesceExcluded("studios"),
        description: coalesceExcluded("description"),
        nextAiringEpisode: sql.raw("excluded.next_airing_episode"),
        nextAiringAt: sql.raw("excluded.next_airing_at"),
        nextAiringUntil: sql.raw("excluded.next_airing_until"),
        anilistSyncedAt: sql.raw("excluded.anilist_synced_at"),
        updatedAt: sql.raw("excluded.updated_at"),
      },
    })
    .returning({
      id: media.id,
      anilistId: media.anilistId,
      malId: media.malId,
    })) as Array<{ id: number; anilistId: number | null; malId: number | null }>

  const xrefRows = inserted.flatMap((row) => {
    const out: Array<{
      mediaId: number
      provider: string
      externalId: string
    }> = []
    if (row.anilistId) {
      out.push({
        mediaId: row.id,
        provider: "anilist",
        externalId: String(row.anilistId),
      })
    }
    if (row.malId) {
      out.push({
        mediaId: row.id,
        provider: "mal",
        externalId: String(row.malId),
      })
    }
    return out
  })

  if (xrefRows.length > 0) {
    await db.insert(mediaXref).values(xrefRows).onConflictDoNothing()
  }

  return inserted.length
}

/**
 * Find which candidate `anilistId`s are missing from `media` or still lack an
 * AniList sync (`anilistSyncedAt IS NULL`) and enrich them in 50-id batches.
 */
export async function enrichUnsyncedMirrorIds(
  ids: number[],
  options: { maxIds?: number; includeSynced?: boolean } = {}
): Promise<number> {
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  )
  if (uniqueIds.length === 0) return 0

  let targetIds = uniqueIds
  if (!options.includeSynced) {
    const syncedSet = new Set<number>()
    for (let i = 0; i < uniqueIds.length; i += QUERY_CHUNK_SIZE) {
      const slice = uniqueIds.slice(i, i + QUERY_CHUNK_SIZE)
      const rows = (await db
        .select({
          anilistId: media.anilistId,
          anilistSyncedAt: media.anilistSyncedAt,
        })
        .from(media)
        .where(inArray(media.anilistId, slice))) as Array<{
        anilistId: number | null
        anilistSyncedAt: Date | null
      }>

      for (const row of rows) {
        if (row.anilistId && row.anilistSyncedAt) syncedSet.add(row.anilistId)
      }
    }
    targetIds = uniqueIds.filter((id) => !syncedSet.has(id))
  }

  if (options.maxIds != null && targetIds.length > options.maxIds) {
    targetIds = targetIds.slice(0, options.maxIds)
  }

  if (targetIds.length === 0) return 0

  let enriched = 0
  for (let i = 0; i < targetIds.length; i += ANILIST_BATCH_SIZE) {
    const batch = targetIds.slice(i, i + ANILIST_BATCH_SIZE)
    const fetched = await fetchAniListMediaBatch(batch)
    if (fetched.length > 0) {
      enriched += await upsertAniListMediaBatch(fetched)
    }
  }

  return enriched
}
