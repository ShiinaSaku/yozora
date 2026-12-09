import { and, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { animeEntries, episodeProgress } from "@/lib/db/schema"

export const MAX_TRACKED_EPISODES = 10_000

export interface EpisodeRecord {
  episode: number
  watched: boolean
  watchedAt: string | null
  note: string | null
}

type WatchRow = { episode: number; watchedAt: Date | null; note: string | null }

/** Imported or legacy counts fill the earliest gaps without inventing dates. */
export function projectEpisodeProgress(
  progress: number,
  limit: number,
  rows: readonly WatchRow[]
): EpisodeRecord[] {
  const byEpisode = new Map(rows.map((row) => [row.episode, row]))
  const highest = rows.reduce((max, row) => Math.max(max, row.episode), 0)
  const total = Math.min(
    MAX_TRACKED_EPISODES,
    Math.max(limit, progress, highest)
  )
  let inferred = Math.max(0, progress - rows.length)

  return Array.from({ length: total }, (_, index) => {
    const episode = index + 1
    const row = byEpisode.get(episode)
    const inferredWatched = !row && inferred > 0
    if (inferredWatched) inferred--
    return {
      episode,
      watched: Boolean(row) || inferredWatched,
      watchedAt: row?.watchedAt?.toISOString() ?? null,
      note: row?.note ?? null,
    }
  })
}

export function progressEntryFilter(userId: string, anilistId: number) {
  return and(
    eq(animeEntries.userId, userId),
    eq(animeEntries.anilistId, anilistId)
  )
}

type EntryFilter = ReturnType<typeof progressEntryFilter>

function countEpisodeRows() {
  return sql<number>`(select count(*)::integer from ${episodeProgress} where ${episodeProgress.entryId} = ${animeEntries.id})`
}

/** Statement 1 for diary batches: serialize writes on the parent row. */
export function lockProgressEntry(filter: EntryFilter) {
  return db
    .select({ progress: animeEntries.progress })
    .from(animeEntries)
    .where(filter)
    .for("no key update")
}

/**
 * Fill the earliest gaps up to the effective count, retaining sparse watched
 * episodes and their note/date. The schema requires a date on materialized rows;
 * its default records when the inferred watch was materialized, not imported.
 * This statement must come after locking/upserting the entry in a batch.
 */
export function fillEpisodeProgress(
  filter: EntryFilter,
  { minimum = 0, increment = 0 }: { minimum?: number; increment?: number } = {}
) {
  return db.execute(sql`
    with tracked as (
      select ${animeEntries.id} as entry_id, ${countEpisodeRows()} as actual,
        greatest(${animeEntries.progress}, ${minimum}::integer) as recorded,
        ${animeEntries.totalEpisodes} as total
      from ${animeEntries} where ${filter}
    ), target as (
      select entry_id, actual, least(
        ${MAX_TRACKED_EPISODES}::integer,
        greatest(actual, recorded) + case
          when total > 0 and greatest(actual, recorded) >= total then 0
          else ${increment}::integer
        end
      ) as desired
      from tracked
    )
    insert into ${episodeProgress} (entry_id, episode)
    select target.entry_id, candidate.episode
    from target cross join lateral generate_series(1, target.desired) as candidate(episode)
    where not exists (
      select 1 from ${episodeProgress}
      where ${episodeProgress.entryId} = target.entry_id
        and ${episodeProgress.episode} = candidate.episode
    )
    order by candidate.episode
    limit (select greatest(0, desired - actual) from target)
    on conflict (entry_id, episode) do nothing
  `)
}

/** User explicitly set a count in the save form: trim from the highest end. */
export function trimEpisodeCount(filter: EntryFilter, progress: number) {
  return db.execute(sql`
    delete from ${episodeProgress} where ${episodeProgress.id} in (
      select ${episodeProgress.id} from ${episodeProgress}
      inner join ${animeEntries} on ${episodeProgress.entryId} = ${animeEntries.id}
      where ${filter} order by ${episodeProgress.episode}
      offset ${progress}
    )
  `)
}

/** Explicit cursor action: set the watched prefix rather than an episode count. */
export function fillWatchedPrefix(filter: EntryFilter, episode: number) {
  return db.execute(sql`
    insert into ${episodeProgress} (entry_id, episode)
    select ${animeEntries.id}, candidate.episode
    from ${animeEntries} cross join generate_series(1, ${episode}::integer) as candidate(episode)
    where ${filter}
    on conflict (entry_id, episode) do nothing
  `)
}

export function syncEpisodeProgress(
  filter: EntryFilter,
  mode: "diary" | "increment" | "prefix"
) {
  const progress = countEpisodeRows()
  const knownTotal = sql`${animeEntries.totalEpisodes} > 0`
  const reachedEnd = sql`${knownTotal} and ${progress} >= ${animeEntries.totalEpisodes}`
  const stillCompleted = sql`${reachedEnd} or (${animeEntries.status} = 'completed' and not coalesce(${knownTotal}, false) and ${progress} >= ${animeEntries.progress})`
  const status =
    mode === "increment"
      ? sql`case when ${reachedEnd} then 'completed'::library_status when ${animeEntries.status} = 'rewatching' then 'rewatching'::library_status else 'watching'::library_status end`
      : sql`case when ${stillCompleted} then 'completed'::library_status when ${animeEntries.status} = 'completed' then 'watching'::library_status else ${animeEntries.status} end`
  return db
    .update(animeEntries)
    .set({
      progress,
      status,
      completedAt: sql`case when ${mode === "increment" ? reachedEnd : stillCompleted} then coalesce(${animeEntries.completedAt}, now()) else null end`,
      updatedAt: sql`now()`,
    })
    .where(filter)
    .returning()
}
