import "zod/compile"
import { and, eq, gt, lte, sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { animeEntries, episodeProgress, type AnimeEntry } from "@/lib/db/schema"
import {
  fillEpisodeProgress,
  fillWatchedPrefix,
  lockProgressEntry,
  MAX_TRACKED_EPISODES,
  progressEntryFilter,
  projectEpisodeProgress,
  syncEpisodeProgress,
  type EpisodeRecord,
} from "./episode-progress"

export type { EpisodeRecord } from "./episode-progress"

type EpisodeChange = Pick<AnimeEntry, "progress" | "status" | "completedAt">

function episodeChange({
  progress,
  status,
  completedAt,
}: AnimeEntry): EpisodeChange {
  return { progress, status, completedAt }
}

const anilistIdSchema = z.compile(z.number().int().positive())
const cursorSchema = z.compile(
  z.number().int().min(0).max(MAX_TRACKED_EPISODES)
)

const toggleSchema = z.compile(
  z.object({
    anilistId: z.number().int().positive(),
    episode: z.number().int().min(1).max(MAX_TRACKED_EPISODES),
    watched: z.boolean(),
    note: z.string().trim().max(500).optional().nullable(),
  })
)

export async function listEpisodeProgress(
  userId: string,
  rawAnilistId: number,
  limit: number
): Promise<EpisodeRecord[]> {
  const anilistId = anilistIdSchema.parse(rawAnilistId)
  // One snapshot: a concurrent edit cannot leave us with an older count and
  // newer episode rows (or vice versa).
  const rows = await db
    .select({
      progress: animeEntries.progress,
      totalEpisodes: animeEntries.totalEpisodes,
      episode: episodeProgress.episode,
      watchedAt: episodeProgress.watchedAt,
      note: episodeProgress.note,
    })
    .from(animeEntries)
    .leftJoin(episodeProgress, eq(episodeProgress.entryId, animeEntries.id))
    .where(progressEntryFilter(userId, anilistId))
  const entry = rows[0]
  if (!entry) return []

  return projectEpisodeProgress(
    entry.progress,
    Math.max(limit, entry.totalEpisodes ?? 0),
    rows.flatMap(({ episode, note, watchedAt }) =>
      episode === null ? [] : [{ episode, note, watchedAt }]
    )
  )
}

export async function setEpisodeWatched(
  userId: string,
  rawInput: unknown
): Promise<EpisodeChange> {
  const input = toggleSchema.parse(rawInput)
  const entry = progressEntryFilter(userId, input.anilistId)
  const editable = and(entry, lte(animeEntries.progress, MAX_TRACKED_EPISODES))
  const update = input.watched
    ? db.execute(sql`
        insert into ${episodeProgress} (entry_id, episode, note)
        select ${animeEntries.id}, ${input.episode}, ${input.note || null}
        from ${animeEntries} where ${editable}
        on conflict (entry_id, episode) ${input.note === undefined ? sql`do nothing` : sql`do update set note = excluded.note`}
      `)
    : db.execute(sql`
        delete from ${episodeProgress} using ${animeEntries}
        where ${episodeProgress.entryId} = ${animeEntries.id}
          and ${episodeProgress.episode} = ${input.episode} and ${editable}
      `)

  const [entries, , , [saved]] = await db.batch([
    lockProgressEntry(entry),
    fillEpisodeProgress(editable),
    update,
    syncEpisodeProgress(editable, "diary"),
  ])
  if (entries.length === 0)
    throw new Error("Add this anime to your library first")
  if (!saved)
    throw new Error("Set progress within the episode tracking limit first")
  return episodeChange(saved)
}

/** Set an exact watched prefix, including explicitly rewinding to zero. */
export async function setProgressUpTo(
  userId: string,
  rawAnilistId: number,
  rawEpisode: number
): Promise<EpisodeChange> {
  const anilistId = anilistIdSchema.parse(rawAnilistId)
  const episode = cursorSchema.parse(rawEpisode)
  const entry = progressEntryFilter(userId, anilistId)
  const [, , , [saved]] = await db.batch([
    lockProgressEntry(entry),
    fillWatchedPrefix(entry, episode),
    db.execute(sql`
      delete from ${episodeProgress} using ${animeEntries}
      where ${episodeProgress.entryId} = ${animeEntries.id}
        and ${gt(episodeProgress.episode, episode)} and ${entry}
    `),
    syncEpisodeProgress(entry, "prefix"),
  ])
  if (!saved) throw new Error("Add this anime to your library first")
  return episodeChange(saved)
}
