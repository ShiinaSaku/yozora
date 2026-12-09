CREATE TABLE "journal_bookmarks" (
	"user_id" text,
	"anilist_id" integer,
	"theme_id" integer,
	CONSTRAINT "journal_bookmarks_pkey" PRIMARY KEY("user_id","anilist_id","theme_id")
);
--> statement-breakpoint
CREATE TABLE "journal_episodes" (
	"user_id" text,
	"anilist_id" integer,
	"episode" integer,
	"note" text,
	"favorite" boolean DEFAULT false NOT NULL,
	CONSTRAINT "journal_episodes_pkey" PRIMARY KEY("user_id","anilist_id","episode"),
	CONSTRAINT "journal_episodes_episode_range" CHECK ("episode" between 1 and 10000)
);
--> statement-breakpoint
CREATE TABLE "journal_rewatches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"anilist_id" integer NOT NULL,
	"episode" integer NOT NULL,
	"watched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_rewatches_episode_range" CHECK ("episode" between 1 and 10000)
);
--> statement-breakpoint
CREATE INDEX "journal_rewatches_owner_history_idx" ON "journal_rewatches" ("user_id","anilist_id","watched_at","id");--> statement-breakpoint
ALTER TABLE "journal_bookmarks" ADD CONSTRAINT "journal_bookmarks_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "journal_episodes" ADD CONSTRAINT "journal_episodes_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "journal_rewatches" ADD CONSTRAINT "journal_rewatches_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;