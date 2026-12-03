/**
 * Enrich `media` mirror rows with full AniList metadata (AniList covers,
 * canonical genres, average scores, descriptions, banners, and trailers).
 *
 * Prioritises anime referenced in user libraries (`anime_entries`) and pinned
 * profile showcases so profile and library cards serve rich AniList metadata
 * from Postgres with zero runtime AniList requests, then walks remaining
 * unsynced rows ordered by recency and community score.
 *
 * Usage:
 *   bun --env-file=.env scripts/ingest/anilist.ts --scope entries
 *   bun --env-file=.env scripts/ingest/anilist.ts --limit 500
 *   bun --env-file=.env scripts/ingest/anilist.ts --fresh --force
 */
import { sql } from "drizzle-orm"
import { fetchAniListMediaBatch } from "../../src/lib/anilist"
import { upsertAniListMediaBatch } from "../../src/lib/server/media-mirror"
import {
  chunk,
  describeError,
  finishRun,
  isStorageFullError,
  isTransientError,
  measureStorage,
  mediaRowWidth,
  openRun,
  queryRows,
  saveCheckpoint,
  sleep,
} from "./lib"

const PROVIDER = "anilist"
const KIND = "enrich"
const BATCH_SIZE = 50
const PAUSE_BETWEEN_REQUESTS_MS = 350

function parseArgs(): Map<string, string> {
  const args = new Map<string, string>()
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (!token.startsWith("--")) continue
    const [flag, inline] = token.slice(2).split("=")
    if (inline !== undefined) args.set(flag, inline)
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
      args.set(flag, argv[++i])
    } else {
      args.set(flag, "true")
    }
  }
  return args
}

async function loadCandidateIds(
  scope: string,
  limit: number | null,
  force: boolean
): Promise<number[]> {
  const entryRows = await queryRows<{ id: number }>(
    force
      ? sql`
          SELECT DISTINCT id FROM (
            SELECT anilist_id AS id FROM anime_entries
            UNION
            SELECT unnest(pinned_anime_ids) AS id FROM user_profiles WHERE pinned_anime_ids IS NOT NULL
          ) refs
          WHERE id > 0
          ORDER BY id ASC
        `
      : sql`
          SELECT DISTINCT refs.id
          FROM (
            SELECT anilist_id AS id FROM anime_entries
            UNION
            SELECT unnest(pinned_anime_ids) AS id FROM user_profiles WHERE pinned_anime_ids IS NOT NULL
          ) refs
          LEFT JOIN media m ON m.anilist_id = refs.id
          WHERE refs.id > 0 AND (m.id IS NULL OR m.anilist_synced_at IS NULL)
          ORDER BY refs.id ASC
        `
  )

  const seen = new Set<number>()
  const ordered: number[] = []
  for (const row of entryRows) {
    if (row.id > 0 && !seen.has(row.id)) {
      seen.add(row.id)
      ordered.push(row.id)
    }
  }

  if (scope === "entries" || (limit !== null && ordered.length >= limit)) {
    return limit !== null ? ordered.slice(0, limit) : ordered
  }

  const remaining = limit !== null ? limit - ordered.length : null
  const catalogRows = await queryRows<{ id: number }>(
    force
      ? sql`
          SELECT m.anilist_id AS id
          FROM media m
          WHERE m.anilist_id IS NOT NULL AND m.anilist_id > 0
          ORDER BY m.season_year DESC NULLS LAST, m.community_score DESC NULLS LAST, m.anilist_id ASC
          ${remaining !== null ? sql`LIMIT ${remaining}` : sql``}
        `
      : sql`
          SELECT m.anilist_id AS id
          FROM media m
          WHERE m.anilist_id IS NOT NULL AND m.anilist_id > 0 AND m.anilist_synced_at IS NULL
          ORDER BY m.season_year DESC NULLS LAST, m.community_score DESC NULLS LAST, m.anilist_id ASC
          ${remaining !== null ? sql`LIMIT ${remaining}` : sql``}
        `
  )

  for (const row of catalogRows) {
    if (row.id > 0 && !seen.has(row.id)) {
      seen.add(row.id)
      ordered.push(row.id)
    }
  }

  return limit !== null ? ordered.slice(0, limit) : ordered
}

async function main() {
  const args = parseArgs()
  const scope = args.get("scope") ?? "all"
  const rawLimit = Number(args.get("limit") ?? 0)
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : null
  const force = args.has("force")
  const fresh = args.has("fresh")

  const ids = await loadCandidateIds(scope, limit, force)
  if (ids.length === 0) {
    console.log("All target media rows are already synced with AniList.")
    return
  }

  console.log(
    `AniList enrichment queue: ${ids.length} anime (scope=${scope}, force=${force})`
  )

  const run = await openRun({
    provider: PROVIDER,
    kind: `${KIND}:${scope}`,
    sourceVersion: new Date().toISOString().slice(0, 10),
    total: ids.length,
    fresh,
  })

  const startOffset = Number(run.cursor?.offset ?? 0)
  let processed = run.processed
  let failed = run.failed

  if (run.resumed && startOffset < ids.length) {
    console.log(
      `Resuming run ${run.id} at offset ${startOffset} (processed=${processed}, failed=${failed})`
    )
  } else {
    console.log(`Started run ${run.id}`)
  }

  const before = await measureStorage()
  const baselineMediaBytes =
    before.tables.find((t) => t.table === "media")?.totalBytes ?? 0

  const batches = chunk(ids.slice(startOffset), BATCH_SIZE)
  let offset = startOffset
  const startedAt = Date.now()

  try {
    for (const batch of batches) {
      let written = 0

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const items = await fetchAniListMediaBatch(batch)
          written = await upsertAniListMediaBatch(items)
          failed += Math.max(0, batch.length - items.length)
          break
        } catch (error) {
          if (isStorageFullError(error)) throw error
          if (attempt === 2 || !isTransientError(error)) throw error
          console.warn(
            `  transient failure (${describeError(error).slice(0, 120)}), retrying…`
          )
          await sleep(1000 * (attempt + 1))
        }
      }

      offset += batch.length
      processed += written

      await saveCheckpoint(run, {
        cursor: { offset },
        processed,
        failed,
      })

      const pct = ((offset / ids.length) * 100).toFixed(1)
      console.log(
        `  ${offset}/${ids.length} (${pct}%) enriched=${written} failed=${failed}`
      )

      if (offset < ids.length) {
        await sleep(PAUSE_BETWEEN_REQUESTS_MS)
      }
    }

    const after = await measureStorage()
    const width = await mediaRowWidth()
    const mediaAfter = after.tables.find((t) => t.table === "media")

    const stats = {
      queued: ids.length,
      processed,
      failed,
      databaseBytes: after.databaseBytes,
      databaseBytesBefore: before.databaseBytes,
      mediaBytes: mediaAfter?.totalBytes ?? 0,
      mediaBytesBefore: baselineMediaBytes,
      avgTupleBytes: width.avgTupleBytes,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
    }

    await finishRun(run, "completed", { stats })
    console.log(`\nCompleted in ${stats.durationSeconds}s`)
    console.log(JSON.stringify(stats, null, 2))
  } catch (error) {
    if (isStorageFullError(error)) {
      await finishRun(run, "failed_storage", {
        error: describeError(error),
      })
      console.error(
        "\nSTOPPED: Neon rejected the write — project storage limit reached."
      )
      process.exit(2)
    }

    await finishRun(run, "failed", { error: describeError(error) })
    console.error(`\nFAILED at offset ${offset}:`, describeError(error))
    process.exit(1)
  }
}

await main()
