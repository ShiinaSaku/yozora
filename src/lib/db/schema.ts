import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

export const libraryStatus = pgEnum("library_status", [
  "watching",
  "completed",
  "planning",
  "paused",
  "dropped",
  "rewatching",
])

export const animeEntries = pgTable(
  "anime_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    anilistId: integer("anilist_id").notNull(),
    status: libraryStatus("status").notNull().default("planning"),
    progress: integer("progress").notNull().default(0),
    totalEpisodes: integer("total_episodes"),
    score: integer("score"),
    rewatchCount: integer("rewatch_count").notNull().default(0),
    favorite: boolean("favorite").notNull().default(false),
    private: boolean("private").notNull().default(false),
    notes: text("notes"),
    startedAt: timestamp("started_at"),
    completedAt: timestamp("completed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("anime_entries_user_anilist_unique").on(
      table.userId,
      table.anilistId
    ),
    index("anime_entries_user_status_index").on(table.userId, table.status),
    index("anime_entries_user_updated_index").on(table.userId, table.updatedAt),
    index("anime_entries_user_private_index").on(table.userId, table.private),
  ]
)

export const episodeProgress = pgTable(
  "episode_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => animeEntries.id, { onDelete: "cascade" }),
    episode: integer("episode").notNull(),
    note: text("note"),
    favorite: boolean("favorite").notNull().default(false),
    watchedAt: timestamp("watched_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("episode_progress_entry_episode_unique").on(
      table.entryId,
      table.episode
    ),
  ]
)

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    coverColor: text("cover_color"),
    private: boolean("private").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("collections_user_index").on(table.userId)]
)

export const collectionEntries = pgTable(
  "collection_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => animeEntries.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("collection_entries_collection_entry_unique").on(
      table.collectionId,
      table.entryId
    ),
    index("collection_entries_entry_id_index").on(table.entryId),
  ]
)

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: text("user_id").primaryKey(),
    handle: text("handle").notNull(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    bannerUrl: text("banner_url"),
    bio: text("bio"),
    isPublic: boolean("is_public").notNull().default(true),
    anilistUsername: text("anilist_username"),
    malUsername: text("mal_username"),
    pinnedAnimeIds: integer("pinned_anime_ids").array(),
    favoriteGenres: text("favorite_genres").array(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_profiles_handle_unique").on(table.handle)]
)

/* ------------------------------------------------------------------ *
 * Catalog mirror
 *
 * The ingest pipeline (scripts/ingest/) materialises upstream metadata into
 * these tables so the site can serve catalog reads from Postgres instead of
 * calling AniList on the request path. Upstreams become replaceable jobs; the
 * database is the single serving contract.
 *
 * `sourceKey` is the stable identity (`provider:externalId`, chosen by provider
 * priority) so a row can be upserted idempotently before AniList ever sees it —
 * aodb rows exist without an AniList id. `anilistId` is denormalised for joins.
 * ------------------------------------------------------------------ */

export const media = pgTable(
  "media",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sourceKey: text("source_key").notNull(),
    sourcePrimary: text("source_primary").notNull(),
    anilistId: integer("anilist_id"),
    malId: integer("mal_id"),

    titleDefault: text("title_default").notNull(),
    titleRomaji: text("title_romaji"),
    titleEnglish: text("title_english"),
    titleNative: text("title_native"),
    synonyms: text("synonyms").array(),

    format: text("format"),
    status: text("status"),
    episodes: integer("episodes"),
    durationSeconds: integer("duration_seconds"),
    season: text("season"),
    seasonYear: integer("season_year"),
    startYear: integer("start_year"),

    // averageScore: AniList 0-100. communityScore: aodb/ODbL aggregate, 0-100.
    averageScore: integer("average_score"),
    communityScore: real("community_score"),
    popularity: integer("popularity"),
    favourites: integer("favourites"),

    coverMedium: text("cover_medium"),
    coverLarge: text("cover_large"),
    coverExtraLarge: text("cover_extra_large"),
    coverColor: text("cover_color"),
    bannerImage: text("banner_image"),
    thumbnail: text("thumbnail"),

    trailerId: text("trailer_id"),
    trailerSite: text("trailer_site"),
    trailerThumbnail: text("trailer_thumbnail"),

    genres: text("genres").array(),
    tags: text("tags").array(),
    studios: text("studios").array(),
    producers: text("producers").array(),

    description: text("description"),

    // Relation graph as AniList ids; the cheapest way to keep the graph without
    // a join table until the detail pages actually read from Postgres.
    relatedAnilistIds: integer("related_anilist_ids").array(),

    nextAiringEpisode: integer("next_airing_episode"),
    nextAiringAt: integer("next_airing_at"),
    nextAiringUntil: integer("next_airing_until"),

    // Self-hosted Cloudflare R2 pre-encoded AVIF/WebP asset prefixes (`tools/media-sync`).
    coverAssetKey: text("cover_asset_key"),
    bannerAssetKey: text("banner_asset_key"),
    clearlogoAssetKey: text("clearlogo_asset_key"),
    assetSource: text("asset_source"),
    assetsSyncedAt: timestamp("assets_synced_at"),

    aodbSyncedAt: timestamp("aodb_synced_at"),
    anilistSyncedAt: timestamp("anilist_synced_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("media_source_key_unique").on(table.sourceKey),
    index("media_anilist_id_index").on(table.anilistId),
    index("media_popularity_index").on(table.popularity),
    index("media_season_index").on(table.seasonYear, table.season),
  ]
)

/** External id mapping: `anilist`, `mal`, `kitsu`, `anidb`, `animeplanet`, `annict`, `tmdb`, `tvdb`, `imdb`. */
export const mediaXref = pgTable(
  "media_xref",
  {
    mediaId: bigint("media_id", { mode: "number" })
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    externalId: text("external_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.externalId] }),
    index("media_xref_media_id_index").on(table.mediaId),
  ]
)

/**
 * One row per ingest attempt. `cursor` is the resumable checkpoint, so a run
 * killed by a rate limit, a deploy or Neon's storage cap can continue where it
 * stopped instead of re-fetching from scratch.
 */
export const ingestRun = pgTable(
  "ingest_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    kind: text("kind").notNull(),
    /** running | completed | failed | failed_storage */
    status: text("status").notNull().default("running"),
    sourceVersion: text("source_version"),
    cursor: jsonb("cursor").$type<Record<string, unknown> | null>(),
    total: integer("total"),
    processed: integer("processed").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    error: text("error"),
    stats: jsonb("stats").$type<Record<string, unknown> | null>(),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    finishedAt: timestamp("finished_at"),
  },
  (table) => [
    index("ingest_run_provider_kind_index").on(table.provider, table.kind),
    index("ingest_run_status_index").on(table.status),
  ]
)

export * from "./auth-schema"

export type AnimeEntry = typeof animeEntries.$inferSelect
export type NewAnimeEntry = typeof animeEntries.$inferInsert
export type UserProfile = typeof userProfiles.$inferSelect
export type NewUserProfile = typeof userProfiles.$inferInsert
export type Collection = typeof collections.$inferSelect
export type CollectionEntry = typeof collectionEntries.$inferSelect
export type EpisodeProgress = typeof episodeProgress.$inferSelect
export type MediaRecord = typeof media.$inferSelect
export type NewMediaRecord = typeof media.$inferInsert
export type MediaXref = typeof mediaXref.$inferSelect
export type NewMediaXref = typeof mediaXref.$inferInsert
export type IngestRun = typeof ingestRun.$inferSelect
export type NewIngestRun = typeof ingestRun.$inferInsert
