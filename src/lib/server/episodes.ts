import "zod/compile"
import { and, asc, eq, sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { animeEntries, episodeProgress } from "@/lib/db/schema"

/**
 * Per-episode watch tracking.
 *
 * The `episode_progress` table has existed since the first schema and nothing
 * ever wrote to it — the UI only ever nudged a single `progress` integer. These
 * operations make the per-episode record the source of truth and keep
 * `anime_entries.progress` derived from it, so the two cannot disagree.
 */

const entryRefSchema = z.compile(
  z.object({ anilistId: z.number().int().positive() })
)

const toggleSchema = z.compile(
  z.object({
    anilistId: z.number().int().positive(),
    episode: z.number().int().min(1).max(10_000),
    watched: z.boolean(),
    note: z.string().trim().max(500).optional().nullable(),
  })
)

export interface EpisodeRecord {
  episode: number
  watched: boolean
  watchedAt: string | null
  note: string | null
}

/** Resolve the user's entry id for an AniList id, or null when untracked. */
async function findEntry(
  userId: string,
  anilistId: number
): Promise<{ id: string; totalEpisodes: number | null } | null> {
  const [row] = (await db
    .select({
      id: animeEntries.id,
      totalEpisodes: animeEntries.totalEpisodes,
    })
    .from(animeEntries)
    .where(
      and(
        eq(animeEntries.userId, userId),
        eq(animeEntries.anilistId, anilistId)
      )
    )
    .limit(1)) as { id: string; totalEpisodes: number | null }[]

  return row ?? null
}

/**
 * Watched episodes for one anime, as a dense list from 1..limit.
 *
 * `limit` comes from the caller (the catalog's episode count) because the
 * database only stores episodes that were actually marked.
 */
export async function listEpisodeProgress(
  userId: string,
  rawAnilistId: number,
  limit: number
): Promise<EpisodeRecord[]> {
  const { anilistId } = entryRefSchema.parse({ anilistId: rawAnilistId })
  const entry = await findEntry(userId, anilistId)
  if (!entry) return []

  const rows = await db
    .select()
    .from(episodeProgress)
    .where(eq(episodeProgress.entryId, entry.id))
    .orderBy(asc(episodeProgress.episode))

  const byEpisode = new Map(rows.map((row) => [row.episode, row]))
  const total = Math.max(limit, entry.totalEpisodes ?? 0, rows.length)

  return Array.from({ length: total }, (_, index) => {
    const episode = index + 1
    const row = byEpisode.get(episode)
    return {
      episode,
      watched: Boolean(row),
      watchedAt: row?.watchedAt ? row.watchedAt.toISOString() : null,
      note: row?.note ?? null,
    }
  })
}

/**
 * Recompute `anime_entries.progress` from the episode rows.
 *
 * Progress is the *count* of watched episodes, which is what AniList and MAL
 * mean by progress and what the grid shows. Using "highest contiguous episode"
 * instead would let the grid display five ticked boxes while the counter read 0,
 * because a gap in the middle reset the run.
 */
async function syncEntryProgress(
  entryId: string,
  totalEpisodes: number | null
): Promise<number> {
  const watched = await db
    .select({ episode: episodeProgress.episode })
    .from(episodeProgress)
    .where(eq(episodeProgress.entryId, entryId))
    .orderBy(asc(episodeProgress.episode))

  const progress = watched.length

  const reachedEnd =
    totalEpisodes !== null && totalEpisodes > 0 && progress >= totalEpisodes

  await db
    .update(animeEntries)
    .set({
      progress,
      // Reaching the end completes the entry; rewinding back below the end has
      // to undo that, otherwise an accidental click is permanent.
      status: reachedEnd
        ? "completed"
        : sql`case when ${animeEntries.status} = 'completed' then 'watching'::library_status else ${animeEntries.status} end`,
      completedAt: reachedEnd
        ? sql`coalesce(${animeEntries.completedAt}, now())`
        : null,
      updatedAt: new Date(),
    })
    .where(eq(animeEntries.id, entryId))

  return progress
}

export async function setEpisodeWatched(
  userId: string,
  rawInput: unknown
): Promise<{ progress: number }> {
  const input = toggleSchema.parse(rawInput)
  const entry = await findEntry(userId, input.anilistId)
  if (!entry) throw new Error("Add this anime to your library first")

  if (input.watched) {
    await db
      .insert(episodeProgress)
      .values({
        entryId: entry.id,
        episode: input.episode,
        note: input.note || null,
        watchedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [episodeProgress.entryId, episodeProgress.episode],
        set: { note: input.note || null },
      })
  } else {
    await db
      .delete(episodeProgress)
      .where(
        and(
          eq(episodeProgress.entryId, entry.id),
          eq(episodeProgress.episode, input.episode)
        )
      )
  }

  const progress = await syncEntryProgress(entry.id, entry.totalEpisodes)
  return { progress }
}

/**
 * Move the watch cursor to exactly `episode`.
 *
 * Marks 1..episode watched and clears anything above it, so the result is
 * unambiguous: "watched up to N". Doing only the delete half would leave
 * progress at 0, because progress is derived from contiguous stored rows.
 */
export async function setProgressUpTo(
  userId: string,
  rawAnilistId: number,
  episode: number
): Promise<{ progress: number }> {
  const { anilistId } = entryRefSchema.parse({ anilistId: rawAnilistId })
  const entry = await findEntry(userId, anilistId)
  if (!entry) throw new Error("Add this anime to your library first")

  if (episode > 0) {
    const values = Array.from({ length: episode }, (_, index) => ({
      entryId: entry.id,
      episode: index + 1,
      watchedAt: new Date(),
    }))
    // Chunked so a long-running series does not build one enormous statement.
    for (let i = 0; i < values.length; i += 100) {
      await db
        .insert(episodeProgress)
        .values(values.slice(i, i + 100))
        .onConflictDoNothing()
    }
  }

  await db
    .delete(episodeProgress)
    .where(
      and(
        eq(episodeProgress.entryId, entry.id),
        sql`${episodeProgress.episode} > ${episode}`
      )
    )

  const progress = await syncEntryProgress(entry.id, entry.totalEpisodes)
  return { progress }
}
