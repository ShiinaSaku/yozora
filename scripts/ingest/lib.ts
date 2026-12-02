/**
 * Shared plumbing for the catalog ingest scripts.
 *
 * Three concerns live here:
 *  1. Resumable run bookkeeping in `ingest_run` (cursor + counters), so a run
 *     killed by a rate limit, a deploy, or Neon's storage cap continues instead
 *     of restarting from zero.
 *  2. Graceful handling of Neon's project-storage errors — the write path must
 *     stop cleanly with its cursor saved, never with an unhandled exception.
 *  3. Storage measurement, which is the entire point of the pilot run: we need
 *     the real bytes per media row before committing to a 20k-row mirror.
 */
import { sql } from "drizzle-orm"
import { db } from "../../src/lib/db"
import { ingestRun } from "../../src/lib/db/schema"

export { db, sql }

export type RunStatus = "running" | "completed" | "failed" | "failed_storage"

export interface RunHandle {
  id: string
  cursor: Record<string, unknown> | null
  processed: number
  failed: number
  /** True when a previous incomplete run was picked up instead of a new one. */
  resumed: boolean
}

/* ------------------------------------------------------------------ *
 * Raw query helpers
 * ------------------------------------------------------------------ */

type ExecResult<T> = T[] | { rows: T[] }

/** `db.execute` return shape differs across drizzle drivers; normalise it. */
export async function queryRows<T>(
  query: ReturnType<typeof sql>
): Promise<T[]> {
  const result = (await db.execute(query)) as unknown as ExecResult<T>
  if (Array.isArray(result)) return result
  return result.rows ?? []
}

/** Postgres returns bigint aggregates as strings; normalise to number. */
export function num(value: unknown): number {
  if (typeof value === "number") return value
  if (typeof value === "string") return Number(value)
  if (typeof value === "bigint") return Number(value)
  return 0
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size))
  return out
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value < 10 ? 2 : 1)} ${units[unit]}`
}

/* ------------------------------------------------------------------ *
 * Neon storage-cap detection
 * ------------------------------------------------------------------ */

const STORAGE_SQLSTATES = new Set([
  "53100", // disk_full
  "53200", // out_of_memory (often surfaces alongside a storage cap)
  "54000", // program_limit_exceeded
  "58P01", // undefined_file — seen when a relation cannot be extended
])

const STORAGE_MESSAGE =
  /project size limit|storage limit|storage full|disk full|could not extend|no space left|exceeded.*(storage|size limit|quota)|data size limit/i

function collectErrorText(error: unknown): string {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; depth < 4 && current; depth++) {
    if (current instanceof Error) {
      parts.push(current.message)
      current = (current as { cause?: unknown }).cause
    } else if (typeof current === "object") {
      const obj = current as { message?: unknown; detail?: unknown }
      if (typeof obj.message === "string") parts.push(obj.message)
      if (typeof obj.detail === "string") parts.push(obj.detail)
      break
    } else {
      parts.push(String(current))
      break
    }
  }
  return parts.join(" | ")
}

/**
 * True when the error is Neon refusing a write because the project hit its
 * storage allowance. Callers must checkpoint and stop rather than retry: the
 * condition cannot clear on its own, and retrying just burns the rate limit.
 */
export function isStorageFullError(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 4 && current; depth++) {
    const code = (current as { code?: unknown }).code
    if (typeof code === "string" && STORAGE_SQLSTATES.has(code)) return true
    current =
      current instanceof Error
        ? (current as { cause?: unknown }).cause
        : undefined
  }
  return STORAGE_MESSAGE.test(collectErrorText(error))
}

/** Transient failures worth a bounded retry (deadlock, dropped connection). */
export function isTransientError(error: unknown): boolean {
  const text = collectErrorText(error)
  return /ECONNRESET|ETIMEDOUT|fetch failed|connection (closed|terminated)|deadlock|too many connections/i.test(
    text
  )
}

export function describeError(error: unknown): string {
  const text = collectErrorText(error)
  return text.slice(0, 900)
}

/* ------------------------------------------------------------------ *
 * Run lifecycle
 * ------------------------------------------------------------------ */

/**
 * Open (or resume) an ingest run.
 *
 * A run is resumable when an earlier one for the same provider/kind/version is
 * still `running` or stopped in a recoverable way (`failed`, `failed_storage`).
 * Pass `fresh: true` to deliberately start over.
 */
export async function openRun(opts: {
  provider: string
  kind: string
  sourceVersion?: string | null
  total?: number | null
  fresh?: boolean
}): Promise<RunHandle> {
  if (!opts.fresh) {
    const [existing] = await db
      .select()
      .from(ingestRun)
      .where(
        sql`${ingestRun.provider} = ${opts.provider}
          AND ${ingestRun.kind} = ${opts.kind}
          AND ${ingestRun.status} IN ('running', 'failed', 'failed_storage')
          AND ${ingestRun.sourceVersion} IS NOT DISTINCT FROM ${opts.sourceVersion ?? null}`
      )
      .orderBy(sql`${ingestRun.startedAt} DESC`)
      .limit(1)

    if (existing) {
      await db
        .update(ingestRun)
        .set({
          status: "running",
          error: null,
          updatedAt: new Date(),
          ...(opts.total != null ? { total: opts.total } : {}),
        })
        .where(sql`${ingestRun.id} = ${existing.id}`)

      return {
        id: existing.id,
        cursor: existing.cursor ?? null,
        processed: existing.processed,
        failed: existing.failed,
        resumed: true,
      }
    }
  }

  const [created] = await db
    .insert(ingestRun)
    .values({
      provider: opts.provider,
      kind: opts.kind,
      sourceVersion: opts.sourceVersion ?? null,
      total: opts.total ?? null,
      status: "running",
    })
    .returning()

  return {
    id: created.id,
    cursor: null,
    processed: 0,
    failed: 0,
    resumed: false,
  }
}

export async function saveCheckpoint(
  handle: RunHandle,
  patch: {
    cursor?: Record<string, unknown> | null
    processed: number
    failed: number
    stats?: Record<string, unknown>
  }
): Promise<void> {
  if (patch.cursor !== undefined) handle.cursor = patch.cursor
  handle.processed = patch.processed
  handle.failed = patch.failed

  await db
    .update(ingestRun)
    .set({
      cursor: patch.cursor ?? handle.cursor,
      processed: patch.processed,
      failed: patch.failed,
      updatedAt: new Date(),
      ...(patch.stats ? { stats: patch.stats } : {}),
    })
    .where(sql`${ingestRun.id} = ${handle.id}`)
}

export async function finishRun(
  handle: RunHandle,
  status: RunStatus,
  opts: { error?: string | null; stats?: Record<string, unknown> } = {}
): Promise<void> {
  await db
    .update(ingestRun)
    .set({
      status,
      error: opts.error ?? null,
      updatedAt: new Date(),
      finishedAt: status === "running" ? null : new Date(),
      ...(opts.stats ? { stats: opts.stats } : {}),
    })
    .where(sql`${ingestRun.id} = ${handle.id}`)
}

/* ------------------------------------------------------------------ *
 * Storage measurement
 * ------------------------------------------------------------------ */

export interface TableSize {
  table: string
  rows: number
  totalBytes: number
  heapBytes: number
  indexBytes: number
  toastBytes: number
}

export interface StorageReport {
  databaseBytes: number
  tables: TableSize[]
}

/** Per-table footprint including indexes and TOAST (descriptions live there). */
export async function measureStorage(): Promise<StorageReport> {
  const [dbSize] = await queryRows<{ bytes: string | number }>(
    sql`SELECT pg_database_size(current_database()) AS bytes`
  )

  const tables = await queryRows<{
    table: string
    total: string
    heap: string
    idx: string
    toast: string
  }>(sql`
    SELECT
      c.relname AS table,
      pg_total_relation_size(c.oid) AS total,
      pg_relation_size(c.oid) AS heap,
      pg_indexes_size(c.oid) AS idx,
      COALESCE(pg_total_relation_size(NULLIF(c.reltoastrelid, 0)), 0) AS toast
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC
  `)

  const counts = await queryRows<{ table: string; rows: string }>(sql`
    SELECT relname AS table, n_live_tup AS rows
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
  `)
  const rowMap = new Map(counts.map((row) => [row.table, num(row.rows)]))

  return {
    databaseBytes: num(dbSize?.bytes),
    tables: tables.map((row) => ({
      table: row.table,
      rows: rowMap.get(row.table) ?? 0,
      totalBytes: num(row.total),
      heapBytes: num(row.heap),
      indexBytes: num(row.idx),
      toastBytes: num(row.toast),
    })),
  }
}

/**
 * Average inline tuple width for `media`. Note this excludes TOASTed values
 * (long descriptions are stored out of line), which is why `measureStorage()`
 * reports `toastBytes` separately.
 */
export async function mediaRowWidth(): Promise<{
  rows: number
  avgTupleBytes: number
  maxTupleBytes: number
}> {
  const [row] = await queryRows<{
    rows: string
    avg: string | null
    max: string | null
  }>(
    sql`SELECT COUNT(*) AS rows, AVG(pg_column_size(m)) AS avg, MAX(pg_column_size(m)) AS max FROM media m`
  )

  return {
    rows: num(row?.rows),
    avgTupleBytes: Math.round(num(row?.avg)),
    maxTupleBytes: Math.round(num(row?.max)),
  }
}
