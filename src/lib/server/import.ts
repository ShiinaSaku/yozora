/**
 * List import: turn an AniList or MyAnimeList library into Yozora entries.
 *
 * The two sources differ in one important way. AniList speaks our language
 * already — its `mediaId` *is* `anime_entries.anilistId` — while MAL only knows
 * its own ids. The bridge for MAL is the `media_xref` table built by the catalog
 * ingest, which maps `mal:<id>` to the media row holding the AniList id.
 *
 * Import semantics, deliberately conservative:
 *  - progress never goes backwards (`greatest`), so importing an old export
 *    cannot erase episodes you have already logged here;
 *  - total episodes are filled from the catalog, not from the source list, so
 *    progress bars work immediately;
 *  - entries the source knows about but we cannot resolve are reported, never
 *    silently dropped.
 */
import { and, eq, inArray, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { animeEntries, media, mediaXref } from "@/lib/db/schema"
import type { ImportedListEntry } from "@/lib/anilist"
import type { MalListEntry } from "@/lib/import/mal"
import { enrichUnsyncedMirrorIds } from "@/lib/server/media-mirror"

export interface ImportResult {
  /** New rows created. */
  added: number
  /** Existing rows updated. */
  updated: number
  /** Source rows we could not map to a catalog title. */
  unmatched: number
  total: number
}

const CHUNK_SIZE = 200

/** AniList ids that already exist in the library, so added/updated can be split. */
async function existingIds(
  userId: string,
  anilistIds: number[]
): Promise<Set<number>> {
  const found = new Set<number>()
  for (let i = 0; i < anilistIds.length; i += CHUNK_SIZE) {
    const slice = anilistIds.slice(i, i + CHUNK_SIZE)
    const rows = (await db
      .select({ anilistId: animeEntries.anilistId })
      .from(animeEntries)
      .where(
        and(
          eq(animeEntries.userId, userId),
          inArray(animeEntries.anilistId, slice)
        )
      )) as { anilistId: number }[]
    for (const row of rows) found.add(row.anilistId)
  }
  return found
}

/** Episode counts from the catalog mirror, so totalEpisodes is correct on import. */
async function episodeCounts(
  anilistIds: number[]
): Promise<Map<number, number>> {
  const counts = new Map<number, number>()
  for (let i = 0; i < anilistIds.length; i += CHUNK_SIZE) {
    const slice = anilistIds.slice(i, i + CHUNK_SIZE)
    const rows = (await db
      .select({ anilistId: media.anilistId, episodes: media.episodes })
      .from(media)
      .where(inArray(media.anilistId, slice))) as {
      anilistId: number | null
      episodes: number | null
    }[]
    for (const row of rows) {
      if (row.anilistId && row.episodes) counts.set(row.anilistId, row.episodes)
    }
  }
  return counts
}

/** Writes a batch of normalised entries, merging rather than clobbering. */
async function upsertEntries(
  userId: string,
  entries: ImportedListEntry[],
  totals: Map<number, number>
): Promise<void> {
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const slice = entries.slice(i, i + CHUNK_SIZE)

    await db
      .insert(animeEntries)
      .values(
        slice.map((entry) => ({
          userId,
          anilistId: entry.anilistId,
          status: entry.status,
          progress: entry.progress,
          totalEpisodes: totals.get(entry.anilistId) ?? null,
          score: entry.score,
          notes: entry.notes,
          // A completed import should record when the user finished it.
          completedAt: entry.status === "completed" ? new Date() : null,
          startedAt: entry.status === "watching" ? new Date() : null,
          updatedAt: new Date(),
        }))
      )
      .onConflictDoUpdate({
        target: [animeEntries.userId, animeEntries.anilistId],
        set: {
          status: sql`excluded.status`,
          // Never lose progress the user logged here after taking the export.
          progress: sql`greatest(${animeEntries.progress}, excluded.progress)`,
          totalEpisodes: sql`coalesce(excluded.total_episodes, ${animeEntries.totalEpisodes})`,
          score: sql`coalesce(excluded.score, ${animeEntries.score})`,
          notes: sql`coalesce(excluded.notes, ${animeEntries.notes})`,
          completedAt: sql`coalesce(${animeEntries.completedAt}, excluded.completed_at)`,
          startedAt: sql`coalesce(${animeEntries.startedAt}, excluded.started_at)`,
          updatedAt: sql`now()`,
        },
      })
  }
}

/** Import a list already expressed in AniList ids. */
export async function importAniListEntries(
  userId: string,
  entries: ImportedListEntry[]
): Promise<ImportResult> {
  if (entries.length === 0) {
    return { added: 0, updated: 0, unmatched: 0, total: 0 }
  }

  const ids = entries.map((entry) => entry.anilistId)
  const [existing, totals] = await Promise.all([
    existingIds(userId, ids),
    episodeCounts(ids),
  ])

  await upsertEntries(userId, entries, totals)

  // Opportunistically enrich unsynced imported titles (capped to 3 batch
  // requests) so new imports render AniList covers, scores, and genres cleanly
  // without risking Worker subrequest limits.
  await enrichUnsyncedMirrorIds(ids, { maxIds: 150 }).catch(() => {})

  return {
    added: ids.filter((id) => !existing.has(id)).length,
    updated: ids.filter((id) => existing.has(id)).length,
    unmatched: 0,
    total: entries.length,
  }
}

/**
 * Resolve MAL ids to AniList ids using the cross-reference table.
 *
 * Anything missing was never linked in the catalog mirror (very old or obscure
 * entries); those are counted as unmatched rather than guessed at by title.
 */
async function resolveMalIds(malIds: number[]): Promise<Map<number, number>> {
  const resolved = new Map<number, number>()
  for (let i = 0; i < malIds.length; i += CHUNK_SIZE) {
    const slice = malIds.slice(i, i + CHUNK_SIZE).map(String)
    const rows = (await db
      .select({
        externalId: mediaXref.externalId,
        anilistId: media.anilistId,
      })
      .from(mediaXref)
      .innerJoin(media, eq(media.id, mediaXref.mediaId))
      .where(
        and(eq(mediaXref.provider, "mal"), inArray(mediaXref.externalId, slice))
      )) as { externalId: string; anilistId: number | null }[]

    for (const row of rows) {
      const malId = Number.parseInt(row.externalId, 10)
      if (Number.isFinite(malId) && row.anilistId) {
        resolved.set(malId, row.anilistId)
      }
    }
  }
  return resolved
}

/** Import a parsed MyAnimeList export. */
export async function importMalEntries(
  userId: string,
  entries: MalListEntry[]
): Promise<ImportResult> {
  if (entries.length === 0) {
    return { added: 0, updated: 0, unmatched: 0, total: 0 }
  }

  const mapping = await resolveMalIds(entries.map((entry) => entry.malId))

  const byAnilistId = new Map<number, ImportedListEntry>()
  let unmatched = 0
  for (const entry of entries) {
    const anilistId = mapping.get(entry.malId)
    if (!anilistId) {
      unmatched++
      continue
    }
    const existing = byAnilistId.get(anilistId)
    if (!existing || entry.progress > existing.progress) {
      byAnilistId.set(anilistId, {
        anilistId,
        status: entry.status,
        progress: entry.progress,
        score: existing?.score ?? entry.score,
        notes: existing?.notes ?? entry.notes,
      })
    }
  }

  const mapped = Array.from(byAnilistId.values())
  const result = await importAniListEntries(userId, mapped)
  return { ...result, unmatched, total: entries.length }
}
