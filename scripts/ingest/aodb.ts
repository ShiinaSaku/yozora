/**
 * Ingest anime-offline-database (ODbL) into the `media` mirror.
 *
 * This is the skeleton layer: titles, synonyms, type, episode count, season,
 * tags, studios and — crucially — the cross-reference set that maps one title to
 * anilist/mal/kitsu/anidb/annict ids. Descriptions, scores of record and the
 * relation graph arrive later from the AniList enrichment pass.
 *
 * Resumable: progress is a plain offset into `data[]`, checkpointed in
 * `ingest_run.cursor`. Because array order is only stable within one release,
 * the run is scoped to `sourceVersion = lastUpdate` and a changed file starts a
 * new run rather than resuming onto shifted offsets.
 *
 * Usage:
 *   bun scripts/ingest/aodb.ts                 # download + ingest
 *   bun scripts/ingest/aodb.ts --file a.json   # use a local copy
 *   bun scripts/ingest/aodb.ts --limit 5000    # cap for a dry run
 *   bun scripts/ingest/aodb.ts --fresh         # ignore the previous run
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { sql } from "drizzle-orm"
import { media, mediaXref, type NewMediaRecord } from "../../src/lib/db/schema"
import {
  chunk,
  db,
  describeError,
  finishRun,
  isStorageFullError,
  isTransientError,
  measureStorage,
  mediaRowWidth,
  openRun,
  saveCheckpoint,
  sleep,
} from "./lib"

const SOURCE_URL =
  "https://github.com/manami-project/anime-offline-database/releases/latest/download/anime-offline-database-minified.json"

const PROVIDER = "aodb"
const KIND = "catalog"
const CHUNK_SIZE = 300
const PROVIDER_ORDER = [
  "anilist",
  "mal",
  "kitsu",
  "anidb",
  "annict",
  "animeplanet",
] as const

type Provider = (typeof PROVIDER_ORDER)[number]

interface AodbEntry {
  sources: string[]
  title: string
  type: string | null
  episodes: number | null
  status: string | null
  animeSeason: { season: string | null; year: number | null } | null
  picture: string | null
  thumbnail: string | null
  duration: { value: number | null; unit: string | null } | null
  score: Record<string, number | null> | null
  synonyms: string[] | null
  studios: string[] | null
  producers: string[] | null
  relatedAnime: string[] | null
  tags: string[] | null
}

interface AodbFile {
  lastUpdate: string
  data: AodbEntry[]
}

const PATTERNS: Array<[Provider, RegExp]> = [
  ["anilist", /anilist\.co\/anime\/(\d+)/i],
  ["mal", /myanimelist\.net\/anime\/(\d+)/i],
  ["kitsu", /kitsu\.(?:app|io)\/anime\/(\d+)/i],
  ["anidb", /anidb\.net\/anime\/(\d+)/i],
  ["annict", /annict\.com\/works\/(\d+)/i],
  ["animeplanet", /anime-planet\.com\/anime\/([^/?#]+)/i],
]

function parseSource(url: string): { provider: Provider; id: string } | null {
  for (const [provider, pattern] of PATTERNS) {
    const match = pattern.exec(url)
    if (match?.[1]) return { provider, id: match[1] }
  }
  return null
}

function normaliseStatus(raw: string | null): string {
  switch ((raw ?? "").toUpperCase()) {
    case "FINISHED":
      return "FINISHED"
    case "ONGOING":
    case "RELEASING":
      return "RELEASING"
    case "UPCOMING":
    case "NOT_YET_RELEASED":
      return "NOT_YET_RELEASED"
    default:
      return "UNKNOWN"
  }
}

function durationSeconds(duration: AodbEntry["duration"]): number | null {
  const value = duration?.value
  if (typeof value !== "number" || value <= 0) return null
  switch ((duration?.unit ?? "").toUpperCase()) {
    case "SECONDS":
      return Math.round(value)
    case "MINUTES":
      return Math.round(value * 60)
    case "HOURS":
      return Math.round(value * 3600)
    default:
      return null
  }
}

/** Only well-known aggregate keys; aodb ships several we do not need. */
function communityScore(score: AodbEntry["score"]): number | null {
  const raw = score?.arithmeticGeometricMean ?? score?.arithmeticMean ?? null
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null
  return Math.round(Math.max(0, Math.min(10, raw)) * 100) / 10
}

function nonEmpty(values: string[] | null | undefined): string[] | null {
  const cleaned = (values ?? []).map((v) => v.trim()).filter(Boolean)
  return cleaned.length > 0 ? cleaned : null
}

interface Built {
  row: NewMediaRecord
  xrefs: Array<{ provider: Provider; externalId: string }>
}

function buildMedia(entry: AodbEntry): Built | null {
  const xrefs: Built["xrefs"] = []
  let anilistId: number | null = null
  let malId: number | null = null

  for (const url of entry.sources ?? []) {
    const parsed = parseSource(url)
    if (!parsed) continue
    xrefs.push({ provider: parsed.provider, externalId: parsed.id })
    if (parsed.provider === "anilist") anilistId = Number(parsed.id)
    if (parsed.provider === "mal") malId = Number(parsed.id)
  }

  if (xrefs.length === 0) return null

  // Stable identity independent of AniList coverage, by provider priority.
  const primary = PROVIDER_ORDER.map((provider) =>
    xrefs.find((xref) => xref.provider === provider)
  ).find(Boolean)
  if (!primary) return null

  const season = entry.animeSeason?.season ?? null
  const year = entry.animeSeason?.year ?? null

  return {
    row: {
      sourceKey: `${primary.provider}:${primary.externalId}`,
      sourcePrimary: primary.provider,
      anilistId,
      malId,
      titleDefault: entry.title,
      synonyms: nonEmpty(entry.synonyms),
      format: entry.type ?? null,
      status: normaliseStatus(entry.status),
      episodes: entry.episodes ?? null,
      durationSeconds: durationSeconds(entry.duration),
      season,
      seasonYear: year,
      startYear: year,
      communityScore: communityScore(entry.score),
      coverLarge: entry.picture ?? null,
      coverMedium: entry.thumbnail ?? null,
      thumbnail: entry.thumbnail ?? null,
      tags: nonEmpty(entry.tags),
      studios: nonEmpty(entry.studios),
      producers: nonEmpty(entry.producers),
      aodbSyncedAt: new Date(),
      updatedAt: new Date(),
    },
    xrefs,
  }
}

async function loadFile(args: Map<string, string>): Promise<AodbFile> {
  const localPath = args.get("file")
  if (localPath) {
    console.log(`Reading ${localPath}`)
    return JSON.parse(await readFile(localPath, "utf8")) as AodbFile
  }

  const here = dirname(fileURLToPath(import.meta.url))
  const cachePath = resolve(here, ".cache/aodb.json")

  try {
    const cached = await readFile(cachePath, "utf8")
    console.log(`Using cached download (${cachePath})`)
    return JSON.parse(cached) as AodbFile
  } catch {
    // No cached copy; download below.
  }

  console.log("Downloading anime-offline-database (~62 MB)…")
  const response = await fetch(SOURCE_URL, {
    headers: { "user-agent": "Yozora/1.0 (https://yozora.moe)" },
  })
  if (!response.ok) throw new Error(`aodb download failed: ${response.status}`)

  const text = await response.text()
  await mkdir(dirname(cachePath), { recursive: true })
  await writeFile(cachePath, text)
  console.log(`Saved to ${cachePath}`)
  return JSON.parse(text) as AodbFile
}

async function upsertBatch(built: Built[]): Promise<number> {
  const rows = built.map((item) => item.row)

  const inserted = await db
    .insert(media)
    .values(rows)
    .onConflictDoUpdate({
      target: media.sourceKey,
      set: {
        anilistId: excluded("anilist_id"),
        malId: excluded("mal_id"),
        titleDefault: excluded("title_default"),
        synonyms: excluded("synonyms"),
        format: excluded("format"),
        status: excluded("status"),
        episodes: excluded("episodes"),
        durationSeconds: excluded("duration_seconds"),
        season: excluded("season"),
        seasonYear: excluded("season_year"),
        startYear: excluded("start_year"),
        communityScore: excluded("community_score"),
        coverLarge: excluded("cover_large"),
        coverMedium: excluded("cover_medium"),
        thumbnail: excluded("thumbnail"),
        tags: excluded("tags"),
        studios: excluded("studios"),
        producers: excluded("producers"),
        aodbSyncedAt: excluded("aodb_synced_at"),
        updatedAt: excluded("updated_at"),
      },
    })
    .returning({ id: media.id, sourceKey: media.sourceKey })

  const idBySourceKey = new Map(inserted.map((row) => [row.sourceKey, row.id]))

  const xrefRows = built.flatMap((item) => {
    const mediaId = idBySourceKey.get(item.row.sourceKey)
    if (!mediaId) return []
    return item.xrefs.map((xref) => ({
      mediaId,
      provider: xref.provider,
      externalId: xref.externalId,
    }))
  })

  for (const group of chunk(xrefRows, CHUNK_SIZE * 4)) {
    await db.insert(mediaXref).values(group).onConflictDoNothing()
  }

  return inserted.length
}

/** `excluded.<column>` reference for the upsert SET clause. */
function excluded(column: string) {
  return sql.raw(`excluded.${column}`)
}

async function main() {
  const args = new Map<string, string>()
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (!token.startsWith("--")) continue
    const [flag, inline] = token.slice(2).split("=")
    if (inline !== undefined) args.set(flag, inline)
    else if (argv[i + 1] && !argv[i + 1].startsWith("--"))
      args.set(flag, argv[++i])
    else args.set(flag, "true")
  }

  const file = await loadFile(args)
  const entries = file.data ?? []
  const limit = Number(args.get("limit") ?? 0) || entries.length
  const target = entries.slice(0, limit)

  console.log(
    `aodb release ${file.lastUpdate}: ${entries.length} entries (this run: ${target.length})`
  )

  const run = await openRun({
    provider: PROVIDER,
    kind: KIND,
    sourceVersion: file.lastUpdate,
    total: target.length,
    fresh: args.has("fresh"),
  })

  const startOffset = Number(run.cursor?.offset ?? 0)
  let processed = run.processed
  let failed = run.failed

  if (run.resumed) {
    console.log(
      `Resuming run ${run.id} at offset ${startOffset} (processed=${processed}, failed=${failed})`
    )
  } else {
    console.log(`Started run ${run.id}`)
  }

  const before = await measureStorage()
  const baselineMediaBytes =
    before.tables.find((t) => t.table === "media")?.totalBytes ?? 0

  let offset = startOffset
  const startedAt = Date.now()

  try {
    while (offset < target.length) {
      const batch = target.slice(offset, offset + CHUNK_SIZE)
      const built = batch
        .map(buildMedia)
        .filter((item): item is Built => item !== null)

      failed += batch.length - built.length
      let written = 0

      if (built.length > 0) {
        // Bounded retry for transient socket blips; a storage cap is fatal and
        // must not be retried (see isStorageFullError).
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            written = await upsertBatch(built)
            break
          } catch (error) {
            if (isStorageFullError(error)) throw error
            if (attempt === 2 || !isTransientError(error)) throw error
            console.warn(
              `  transient write failure (${describeError(error).slice(0, 120)}), retrying…`
            )
            await sleep(1000 * (attempt + 1))
          }
        }
      }

      offset += batch.length
      processed += written

      // Checkpoint at the same cadence as the write, so a kill loses at most
      // one chunk of work.
      await saveCheckpoint(run, {
        cursor: { offset },
        processed,
        failed,
      })

      const pct = ((offset / target.length) * 100).toFixed(1)
      const rate = offset / ((Date.now() - startedAt) / 1000)
      console.log(
        `  ${offset}/${target.length} (${pct}%) written=${written} failed=${failed} ${rate.toFixed(0)}/s`
      )
    }

    const after = await measureStorage()
    const width = await mediaRowWidth()
    const mediaAfter = after.tables.find((t) => t.table === "media")

    const stats = {
      entries: target.length,
      processed,
      failed,
      databaseBytes: after.databaseBytes,
      databaseBytesBefore: before.databaseBytes,
      mediaBytes: mediaAfter?.totalBytes ?? 0,
      mediaBytesBefore: baselineMediaBytes,
      xrefRows: after.tables.find((t) => t.table === "media_xref")?.rows ?? 0,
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
      console.error(`Cursor saved at offset ${offset}. Resume with:`)
      console.error("  bun scripts/ingest/aodb.ts")
      console.error(
        "\nNothing is corrupted; already-written rows are committed."
      )
      process.exit(2)
    }

    await finishRun(run, "failed", { error: describeError(error) })
    console.error(`\nFAILED at offset ${offset}:`, describeError(error))
    console.error("Resume with: bun scripts/ingest/aodb.ts")
    process.exit(1)
  }
}

await main()
