CREATE TYPE "library_status" AS ENUM('watching', 'completed', 'planning', 'paused', 'dropped', 'rewatching');--> statement-breakpoint
CREATE TABLE "anime_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"anilist_id" integer NOT NULL,
	"status" "library_status" DEFAULT 'planning'::"library_status" NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"total_episodes" integer,
	"score" integer,
	"rewatch_count" integer DEFAULT 0 NOT NULL,
	"favorite" boolean DEFAULT false NOT NULL,
	"private" boolean DEFAULT false NOT NULL,
	"notes" text,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"collection_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"cover_color" text,
	"private" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "episode_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"entry_id" uuid NOT NULL,
	"episode" integer NOT NULL,
	"note" text,
	"favorite" boolean DEFAULT false NOT NULL,
	"watched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingest_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"source_version" text,
	"cursor" jsonb,
	"total" integer,
	"processed" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"error" text,
	"stats" jsonb,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" bigserial PRIMARY KEY,
	"source_key" text NOT NULL,
	"source_primary" text NOT NULL,
	"anilist_id" integer,
	"mal_id" integer,
	"title_default" text NOT NULL,
	"title_romaji" text,
	"title_english" text,
	"title_native" text,
	"synonyms" text[],
	"format" text,
	"status" text,
	"episodes" integer,
	"duration_seconds" integer,
	"season" text,
	"season_year" integer,
	"start_year" integer,
	"average_score" integer,
	"community_score" real,
	"popularity" integer,
	"favourites" integer,
	"cover_medium" text,
	"cover_large" text,
	"cover_extra_large" text,
	"cover_color" text,
	"banner_image" text,
	"thumbnail" text,
	"trailer_id" text,
	"trailer_site" text,
	"trailer_thumbnail" text,
	"genres" text[],
	"tags" text[],
	"studios" text[],
	"producers" text[],
	"description" text,
	"related_anilist_ids" integer[],
	"next_airing_episode" integer,
	"next_airing_at" integer,
	"next_airing_until" integer,
	"aodb_synced_at" timestamp,
	"anilist_synced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_xref" (
	"media_id" bigint NOT NULL,
	"provider" text,
	"external_id" text,
	CONSTRAINT "media_xref_pkey" PRIMARY KEY("provider","external_id")
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" text PRIMARY KEY,
	"handle" text NOT NULL,
	"display_name" text NOT NULL,
	"avatar_url" text,
	"banner_url" text,
	"bio" text,
	"is_public" boolean DEFAULT true NOT NULL,
	"anilist_username" text,
	"mal_username" text,
	"pinned_anime_ids" integer[],
	"favorite_genres" text[],
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "anime_entries_user_anilist_unique" ON "anime_entries" ("user_id","anilist_id");--> statement-breakpoint
CREATE INDEX "anime_entries_user_status_index" ON "anime_entries" ("user_id","status");--> statement-breakpoint
CREATE INDEX "anime_entries_user_updated_index" ON "anime_entries" ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "anime_entries_user_private_index" ON "anime_entries" ("user_id","private");--> statement-breakpoint
CREATE UNIQUE INDEX "collection_entries_collection_entry_unique" ON "collection_entries" ("collection_id","entry_id");--> statement-breakpoint
CREATE INDEX "collection_entries_entry_id_index" ON "collection_entries" ("entry_id");--> statement-breakpoint
CREATE INDEX "collections_user_index" ON "collections" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "episode_progress_entry_episode_unique" ON "episode_progress" ("entry_id","episode");--> statement-breakpoint
CREATE INDEX "ingest_run_provider_kind_index" ON "ingest_run" ("provider","kind");--> statement-breakpoint
CREATE INDEX "ingest_run_status_index" ON "ingest_run" ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "media_source_key_unique" ON "media" ("source_key");--> statement-breakpoint
CREATE INDEX "media_anilist_id_index" ON "media" ("anilist_id");--> statement-breakpoint
CREATE INDEX "media_popularity_index" ON "media" ("popularity");--> statement-breakpoint
CREATE INDEX "media_season_index" ON "media" ("season_year","season");--> statement-breakpoint
CREATE INDEX "media_xref_media_id_index" ON "media_xref" ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_handle_unique" ON "user_profiles" ("handle");--> statement-breakpoint
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_collection_id_collections_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_entry_id_anime_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "anime_entries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "episode_progress" ADD CONSTRAINT "episode_progress_entry_id_anime_entries_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "anime_entries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "media_xref" ADD CONSTRAINT "media_xref_media_id_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE CASCADE;