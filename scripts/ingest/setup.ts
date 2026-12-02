/**
 * Create the catalog-mirror tables.
 *
 * Deliberately explicit DDL rather than `drizzle-kit push`: push diffs the whole
 * schema and could alter or drop the existing library tables on a live database.
 * These statements are `IF NOT EXISTS`, so running this repeatedly is safe.
 *
 * The Drizzle definitions in src/lib/db/schema.ts are the source of truth for
 * application code; this file mirrors them for provisioning only. Run
 * `scripts/ingest/verify.ts` afterwards to assert they agree.
 */
import { sql } from "drizzle-orm"
import { db, measureStorage } from "./lib"

const statements = [
  sql`
    CREATE TABLE IF NOT EXISTS media (
      id                  bigserial PRIMARY KEY,
      source_key          text NOT NULL,
      source_primary      text NOT NULL,
      anilist_id          integer,
      mal_id              integer,
      title_default       text NOT NULL,
      title_romaji        text,
      title_english       text,
      title_native        text,
      synonyms            text[],
      format              text,
      status              text,
      episodes            integer,
      duration_seconds    integer,
      season              text,
      season_year         integer,
      start_year          integer,
      average_score       integer,
      community_score     real,
      popularity          integer,
      favourites          integer,
      cover_medium        text,
      cover_large         text,
      cover_extra_large   text,
      cover_color         text,
      banner_image        text,
      thumbnail           text,
      trailer_id          text,
      trailer_site        text,
      trailer_thumbnail   text,
      genres              text[],
      tags                text[],
      studios             text[],
      producers           text[],
      description         text,
      related_anilist_ids integer[],
      next_airing_episode integer,
      next_airing_at      integer,
      next_airing_until   integer,
      aodb_synced_at      timestamp,
      anilist_synced_at   timestamp,
      created_at          timestamp NOT NULL DEFAULT now(),
      updated_at          timestamp NOT NULL DEFAULT now()
    )
  `,
  sql`CREATE UNIQUE INDEX IF NOT EXISTS media_source_key_unique ON media (source_key)`,
  sql`CREATE INDEX IF NOT EXISTS media_anilist_id_index ON media (anilist_id)`,
  sql`CREATE INDEX IF NOT EXISTS media_popularity_index ON media (popularity)`,
  sql`CREATE INDEX IF NOT EXISTS media_season_index ON media (season_year, season)`,

  // Constraint names are spelled out to match what drizzle-kit generates.
  // Inline PRIMARY KEY / REFERENCES let Postgres pick names like
  // `media_xref_pkey`, which then made the next `db:push` drop and recreate
  // them — harmless, but noisy drift between this file and the Drizzle schema.
  sql`
    CREATE TABLE IF NOT EXISTS media_xref (
      media_id    bigint NOT NULL,
      provider    text NOT NULL,
      external_id text NOT NULL,
      CONSTRAINT media_xref_provider_external_id_pk PRIMARY KEY (provider, external_id),
      CONSTRAINT media_xref_media_id_media_id_fk
        FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
    )
  `,
  sql`CREATE INDEX IF NOT EXISTS media_xref_media_id_index ON media_xref (media_id)`,

  sql`
    CREATE TABLE IF NOT EXISTS ingest_run (
      id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider       text NOT NULL,
      kind           text NOT NULL,
      status         text NOT NULL DEFAULT 'running',
      source_version text,
      cursor         jsonb,
      total          integer,
      processed      integer NOT NULL DEFAULT 0,
      failed         integer NOT NULL DEFAULT 0,
      error          text,
      stats          jsonb,
      started_at     timestamp NOT NULL DEFAULT now(),
      updated_at     timestamp NOT NULL DEFAULT now(),
      finished_at    timestamp
    )
  `,
  sql`CREATE INDEX IF NOT EXISTS ingest_run_provider_kind_index ON ingest_run (provider, kind)`,
  sql`CREATE INDEX IF NOT EXISTS ingest_run_status_index ON ingest_run (status)`,
]

async function main() {
  console.log("Creating catalog tables…")
  for (const statement of statements) {
    await db.execute(statement)
  }
  console.log("Done.\n")

  const report = await measureStorage()
  for (const table of report.tables) {
    if (!["media", "media_xref", "ingest_run"].includes(table.table)) continue
    console.log(
      `  ${table.table.padEnd(12)} rows=${String(table.rows).padStart(6)}  total=${(table.totalBytes / 1024).toFixed(1)} KB`
    )
  }
  console.log(
    `\nDatabase size: ${(report.databaseBytes / 1024 / 1024).toFixed(2)} MB`
  )
}

await main()
