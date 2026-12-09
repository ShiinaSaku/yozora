import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  or,
  sql,
} from "drizzle-orm"
import { cacheGet, cacheSet } from "@/lib/cache"
import { db } from "@/lib/db"
import { media, mediaXref, type NewMediaRecord } from "@/lib/db/schema"
import { getMediaCdnBaseUrl, resolveMirroredAssets } from "@/lib/media-assets"
import type {
  AiringScheduleItem,
  Anime,
  AnimeDetailResponse,
} from "@/lib/types/anime"

const FALLBACK_COVER = "https://placehold.co/600x850/171622/F8F7FC?text=Yozora"
const QUERY_CHUNK_SIZE = 500
const ANIME_FORMATS = [
  "TV",
  "TV_SHORT",
  "MOVIE",
  "SPECIAL",
  "OVA",
  "ONA",
  "MUSIC",
] as const

const isAnimeMedia = and(
  isNotNull(media.anilistId),
  inArray(media.format, [...ANIME_FORMATS])
)

function formatTagLabel(tag: string): string {
  return tag.replace(/\b[a-z]/g, (char) => char.toUpperCase())
}

const MIRROR_ANIME_COLUMNS = {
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
  coverAssetKey: media.coverAssetKey,
  bannerAssetKey: media.bannerAssetKey,
  clearlogoAssetKey: media.clearlogoAssetKey,
}

type MirrorCardRow = {
  anilistId: number | null
  malId: number | null
  titleDefault: string
  titleRomaji: string | null
  titleEnglish: string | null
  titleNative: string | null
  format: string | null
  status: string | null
  episodes: number | null
  durationSeconds: number | null
  seasonYear: number | null
  startYear: number | null
  averageScore: number | null
  communityScore: number | null
  popularity: number | null
  favourites: number | null
  coverMedium: string | null
  coverLarge: string | null
  coverExtraLarge: string | null
  coverColor: string | null
  bannerImage: string | null
  thumbnail: string | null
  trailerId: string | null
  trailerSite: string | null
  trailerThumbnail: string | null
  genres: string[] | null
  tags: string[] | null
  studios: string[] | null
  nextAiringEpisode: number | null
  nextAiringAt: number | null
  nextAiringUntil: number | null
  coverAssetKey: string | null
  bannerAssetKey: string | null
  clearlogoAssetKey: string | null
  description?: string | null
}

function mapMirrorRowToAnime(row: MirrorCardRow): Anime | null {
  if (!row.anilistId) return null

  const english = row.titleEnglish || undefined
  const romaji = row.titleRomaji || undefined
  const native = row.titleNative || undefined
  const title = english || row.titleDefault || romaji || native || "Untitled"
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
  const mirrored = resolveMirroredAssets({
    coverAssetKey: row.coverAssetKey,
    bannerAssetKey: row.bannerAssetKey,
    clearlogoAssetKey: row.clearlogoAssetKey,
  })

  return {
    id: row.anilistId,
    idMal: row.malId || undefined,
    title,
    subtitle,
    cover:
      mirrored.cover ||
      row.coverLarge ||
      row.coverExtraLarge ||
      row.coverMedium ||
      row.thumbnail ||
      FALLBACK_COVER,
    coverMedium:
      mirrored.coverMedium || row.coverMedium || row.thumbnail || undefined,
    coverLarge: mirrored.coverLarge || row.coverLarge || undefined,
    coverExtraLarge:
      mirrored.coverExtraLarge || row.coverExtraLarge || undefined,
    coverAvifSrcSet: mirrored.coverAvifSrcSet,
    coverWebpSrcSet: mirrored.coverWebpSrcSet,
    banner: mirrored.banner || row.bannerImage || undefined,
    bannerAvif: mirrored.bannerAvif,
    bannerWebp: mirrored.bannerWebp,
    bannerAvifSrcSet: mirrored.bannerAvifSrcSet,
    bannerWebpSrcSet: mirrored.bannerWebpSrcSet,
    clearlogo: mirrored.clearlogo,
    clearlogoWebp: mirrored.clearlogoWebp,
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
    description: row.description || undefined,
    titles:
      romaji || english || native ? { romaji, english, native } : undefined,
    trailer:
      row.trailerId?.trim() && row.trailerSite?.trim()
        ? {
            id: row.trailerId.trim(),
            site: row.trailerSite.trim(),
            thumbnail: row.trailerThumbnail?.replace(/\s+/g, "") || undefined,
          }
        : undefined,
    studios:
      row.studios && row.studios.length > 0
        ? row.studios.slice(0, 3)
        : undefined,
    nextAiring:
      row.nextAiringEpisode &&
      row.nextAiringAt &&
      row.nextAiringAt > Math.floor(Date.now() / 1000)
        ? {
            episode: row.nextAiringEpisode,
            airingAt: row.nextAiringAt,
            timeUntilAiring: Math.max(
              0,
              row.nextAiringAt - Math.floor(Date.now() / 1000)
            ),
          }
        : undefined,
  }
}

function dedupeMirrorRows(rows: MirrorCardRow[]): Anime[] {
  const byId = new Map<number, Anime>()
  const order: number[] = []
  for (const row of rows) {
    const candidate = mapMirrorRowToAnime(row)
    if (!candidate) continue
    const existing = byId.get(candidate.id)
    if (!existing) {
      byId.set(candidate.id, candidate)
      order.push(candidate.id)
    } else if (!existing.banner && candidate.banner) {
      byId.set(candidate.id, candidate)
    }
  }
  return order
    .map((id) => byId.get(id))
    .filter((item): item is Anime => Boolean(item))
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
      const rows = (await db
        .select(MIRROR_ANIME_COLUMNS)
        .from(media)
        .where(inArray(media.anilistId, slice))) as MirrorCardRow[]

      for (const candidate of dedupeMirrorRows(rows)) {
        resolved.set(candidate.id, candidate)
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

/**
 * When `PUBLIC_MEDIA_CDN_URL` / `MEDIA_CDN_URL` is set, overlay any R2-mirrored
 * AVIF/WebP asset URLs from Postgres onto live upstream items in one query.
 */
export async function overlayMirroredAssets(items: Anime[]): Promise<Anime[]> {
  if (items.length === 0 || !getMediaCdnBaseUrl()) return items

  const ids = Array.from(
    new Set(items.map((item) => item.id).filter((id) => id > 0))
  )
  if (ids.length === 0) return items

  try {
    const assetMap = new Map<
      number,
      {
        coverAssetKey: string | null
        bannerAssetKey: string | null
        clearlogoAssetKey: string | null
      }
    >()

    for (let i = 0; i < ids.length; i += QUERY_CHUNK_SIZE) {
      const slice = ids.slice(i, i + QUERY_CHUNK_SIZE)
      const rows = (await db
        .select({
          anilistId: media.anilistId,
          coverAssetKey: media.coverAssetKey,
          bannerAssetKey: media.bannerAssetKey,
          clearlogoAssetKey: media.clearlogoAssetKey,
        })
        .from(media)
        .where(inArray(media.anilistId, slice))) as Array<{
        anilistId: number | null
        coverAssetKey: string | null
        bannerAssetKey: string | null
        clearlogoAssetKey: string | null
      }>

      for (const row of rows) {
        if (
          row.anilistId &&
          (row.coverAssetKey || row.bannerAssetKey || row.clearlogoAssetKey)
        ) {
          assetMap.set(row.anilistId, row)
        }
      }
    }

    if (assetMap.size === 0) return items

    return items.map((item) => {
      const row = assetMap.get(item.id)
      if (!row) return item
      const mirrored = resolveMirroredAssets(row)
      return {
        ...item,
        cover: mirrored.cover || item.cover,
        coverMedium: mirrored.coverMedium || item.coverMedium,
        coverLarge: mirrored.coverLarge || item.coverLarge,
        coverExtraLarge: mirrored.coverExtraLarge || item.coverExtraLarge,
        coverAvifSrcSet: mirrored.coverAvifSrcSet || item.coverAvifSrcSet,
        coverWebpSrcSet: mirrored.coverWebpSrcSet || item.coverWebpSrcSet,
        banner: mirrored.banner || item.banner,
        bannerAvif: mirrored.bannerAvif || item.bannerAvif,
        bannerWebp: mirrored.bannerWebp || item.bannerWebp,
        bannerAvifSrcSet: mirrored.bannerAvifSrcSet || item.bannerAvifSrcSet,
        bannerWebpSrcSet: mirrored.bannerWebpSrcSet || item.bannerWebpSrcSet,
        clearlogo: mirrored.clearlogo || item.clearlogo,
        clearlogoWebp: mirrored.clearlogoWebp || item.clearlogoWebp,
      }
    })
  } catch {
    return items
  }
}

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
 * Return the subset of candidate `anilistId`s that are missing from `media`
 * or have not yet been enriched from AniList (`anilistSyncedAt IS NULL`).
 */
export async function filterUnsyncedAnilistIds(
  ids: number[]
): Promise<number[]> {
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0))
  )
  if (uniqueIds.length === 0) return []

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

  return uniqueIds.filter((id) => !syncedSet.has(id))
}

function escapeIlike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&")
}

function getCurrentUtcSeason() {
  const date = new Date()
  const month = date.getUTCMonth() + 1
  const season =
    month <= 3
      ? "WINTER"
      : month <= 6
        ? "SPRING"
        : month <= 9
          ? "SUMMER"
          : "FALL"
  return { season, year: date.getUTCFullYear() }
}

async function withMirrorCache<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  shouldCache: (value: T) => boolean
): Promise<T> {
  const cached = await cacheGet<T>(key)
  if (cached !== null) return cached
  const fresh = await loader()
  if (shouldCache(fresh)) {
    void cacheSet(key, fresh, ttlSeconds)
  }
  return fresh
}

/**
 * Primary catalog collection query backed by the local Postgres `media` table.
 */
export async function getMediaCollectionFromMirror(
  collection: "trending" | "popular" | "seasonal" | "upcoming" | "top",
  limit = 20
): Promise<Anime[]> {
  try {
    return await withMirrorCache(
      `mirror:col:${collection}:${limit}`,
      600,
      async () => {
        const baseFilter = isAnimeMedia
        const { season, year } = getCurrentUtcSeason()
        const selectColumns =
          collection === "trending"
            ? { ...MIRROR_ANIME_COLUMNS, description: media.description }
            : MIRROR_ANIME_COLUMNS

        const condition =
          collection === "seasonal"
            ? and(
                baseFilter,
                eq(media.status, "RELEASING"),
                or(eq(media.seasonYear, year), eq(media.startYear, year))
              )
            : collection === "upcoming"
              ? and(baseFilter, eq(media.status, "NOT_YET_RELEASED"))
              : collection === "top"
                ? and(baseFilter, isNotNull(media.averageScore))
                : collection === "trending"
                  ? and(
                      baseFilter,
                      or(
                        eq(media.status, "RELEASING"),
                        gte(media.seasonYear, year - 1)
                      )
                    )
                  : baseFilter

        const orderBy =
          collection === "top"
            ? [
                desc(sql`coalesce(${media.averageScore}, 0)`),
                desc(sql`coalesce(${media.popularity}, 0)`),
              ]
            : collection === "trending"
              ? [
                  sql`CASE WHEN coalesce(${media.seasonYear}, ${media.startYear}, 0) >= ${year} THEN 0 ELSE 1 END`,
                  desc(sql`coalesce(${media.popularity}, 0)`),
                  desc(sql`coalesce(${media.averageScore}, 0)`),
                ]
              : [
                  desc(sql`coalesce(${media.popularity}, 0)`),
                  desc(sql`coalesce(${media.averageScore}, 0)`),
                ]

        const rows = (await db
          .select(selectColumns)
          .from(media)
          .where(condition)
          .orderBy(...orderBy)
          .limit(limit * 2)) as MirrorCardRow[]

        let items = dedupeMirrorRows(rows).slice(0, limit)

        // If strict seasonal filters come back sparse, broaden to current year/season.
        if (collection === "seasonal" && items.length < 6) {
          const broader = (await db
            .select(selectColumns)
            .from(media)
            .where(
              and(
                baseFilter,
                or(
                  and(eq(media.season, season), eq(media.seasonYear, year)),
                  eq(media.status, "RELEASING")
                )
              )
            )
            .orderBy(desc(sql`coalesce(${media.popularity}, 0)`))
            .limit(limit)) as MirrorCardRow[]
          items = dedupeMirrorRows(broader).slice(0, limit)
        }

        return items
      },
      (items) => items.length >= 6
    )
  } catch (error) {
    console.warn(
      "[MediaMirror] Collection fallback query failed:",
      error instanceof Error ? error.message : error
    )
    return []
  }
}

export async function getSeasonArchiveFromMirror(
  season: "WINTER" | "SPRING" | "SUMMER" | "FALL",
  year: number,
  limit = 100
): Promise<Anime[]> {
  try {
    return await withMirrorCache(
      `mirror:season:${season}:${year}:${limit}`,
      3600,
      async () => {
        const exactRows = (await db
          .select(MIRROR_ANIME_COLUMNS)
          .from(media)
          .where(
            and(
              isAnimeMedia,
              eq(media.seasonYear, year),
              eq(media.season, season)
            )
          )
          .orderBy(desc(sql`coalesce(${media.popularity}, 0)`))
          .limit(limit)) as MirrorCardRow[]

        const exact = dedupeMirrorRows(exactRows)
        if (exact.length >= 12) return exact

        const broaderRows = (await db
          .select(MIRROR_ANIME_COLUMNS)
          .from(media)
          .where(
            and(
              isAnimeMedia,
              eq(media.seasonYear, year),
              or(eq(media.season, season), sql`${media.season} IS NULL`)
            )
          )
          .orderBy(desc(sql`coalesce(${media.popularity}, 0)`))
          .limit(limit)) as MirrorCardRow[]

        return dedupeMirrorRows(broaderRows)
      },
      (items) => items.length >= 6
    )
  } catch {
    return []
  }
}

export async function searchMediaMirror(
  query: string,
  limit = 25
): Promise<Anime[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  try {
    const pattern = `%${escapeIlike(trimmed)}%`
    const prefixPattern = `${escapeIlike(trimmed)}%`
    const rows = (await db
      .select(MIRROR_ANIME_COLUMNS)
      .from(media)
      .where(
        and(
          isAnimeMedia,
          or(
            ilike(media.titleEnglish, pattern),
            ilike(media.titleRomaji, pattern),
            ilike(media.titleDefault, pattern),
            ilike(media.titleNative, pattern),
            sql`array_to_string(coalesce(${media.synonyms}, ARRAY[]::text[]), ' ') ILIKE ${pattern}`
          )
        )
      )
      .orderBy(
        sql`CASE WHEN coalesce(${media.titleEnglish}, ${media.titleDefault}) ILIKE ${prefixPattern} OR ${media.titleRomaji} ILIKE ${prefixPattern} THEN 0 ELSE 1 END`,
        desc(sql`coalesce(${media.popularity}, 0)`)
      )
      .limit(limit * 2)) as MirrorCardRow[]

    return dedupeMirrorRows(rows).slice(0, limit)
  } catch {
    return []
  }
}

export async function getAiringScheduleFromMirror(
  limit = 12
): Promise<AiringScheduleItem[]> {
  try {
    return await withMirrorCache(
      `mirror:airing:${limit}`,
      120,
      async () => {
        const nowEpoch = Math.floor(Date.now() / 1000)
        const rows = (await db
          .select(MIRROR_ANIME_COLUMNS)
          .from(media)
          .where(
            and(
              isAnimeMedia,
              isNotNull(media.nextAiringEpisode),
              gte(media.nextAiringAt, nowEpoch)
            )
          )
          .orderBy(asc(media.nextAiringAt))
          .limit(limit)) as MirrorCardRow[]

        const out: AiringScheduleItem[] = []
        for (const row of rows) {
          const anime = mapMirrorRowToAnime(row)
          if (!anime || !row.nextAiringEpisode || !row.nextAiringAt) continue
          out.push({
            id: anime.id * 1000 + row.nextAiringEpisode,
            episode: row.nextAiringEpisode,
            airingAt: row.nextAiringAt,
            timeUntilAiring: Math.max(0, row.nextAiringAt - nowEpoch),
            media: anime,
          })
        }
        return out
      },
      (items) => items.length > 0
    )
  } catch {
    return []
  }
}

export async function getAnimeDetailFallbackFromMirror(
  id: number
): Promise<AnimeDetailResponse | null> {
  try {
    const rows = (await db
      .select({
        ...MIRROR_ANIME_COLUMNS,
        description: media.description,
        relatedAnilistIds: media.relatedAnilistIds,
      })
      .from(media)
      .where(eq(media.anilistId, id))
      .limit(1)) as Array<
      MirrorCardRow & { relatedAnilistIds: number[] | null }
    >

    const row = rows[0]
    if (!row) return null
    const anime = mapMirrorRowToAnime(row)
    if (!anime) return null

    const relatedIds = (row.relatedAnilistIds ?? []).filter(
      (relId) => Number.isInteger(relId) && relId > 0 && relId !== id
    )
    const relationMap =
      relatedIds.length > 0
        ? await getMediaMirrorByAnilistIds(relatedIds.slice(0, 12))
        : new Map<number, Anime>()

    const primaryTag = anime.tags[0]
    let recommendations: Anime[] = []
    if (primaryTag) {
      const recRows = (await db
        .select(MIRROR_ANIME_COLUMNS)
        .from(media)
        .where(
          and(
            isAnimeMedia,
            sql`${media.anilistId} <> ${id}`,
            or(
              sql`${primaryTag} = ANY(coalesce(${media.genres}, ARRAY[]::text[]))`,
              sql`${primaryTag.toLowerCase()} = ANY(coalesce(${media.tags}, ARRAY[]::text[]))`
            )
          )
        )
        .orderBy(desc(sql`coalesce(${media.popularity}, 0)`))
        .limit(12)) as MirrorCardRow[]

      const excluded = new Set([id, ...relatedIds])
      recommendations = dedupeMirrorRows(recRows)
        .filter((item) => !excluded.has(item.id))
        .slice(0, 8)
    }

    return {
      anime,
      relations: relatedIds
        .map((relId) => relationMap.get(relId))
        .filter((item): item is Anime => Boolean(item)),
      recommendations,
      characters: [],
      externalLinks: [],
    }
  } catch {
    return null
  }
}
