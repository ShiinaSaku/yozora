import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { user } from "./auth-schema"

// Journal rows belong to the account, not an anime library entry: editing or
// clearing progress must not remove someone's notes or rewrite their history.
export const journalEpisodes = pgTable(
  "journal_episodes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    anilistId: integer("anilist_id").notNull(),
    episode: integer("episode").notNull(),
    note: text("note"),
    favorite: boolean("favorite").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.anilistId, table.episode] }),
    check(
      "journal_episodes_episode_range",
      sql`${table.episode} between 1 and 10000`
    ),
  ]
)

export const journalRewatches = pgTable(
  "journal_rewatches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    anilistId: integer("anilist_id").notNull(),
    episode: integer("episode").notNull(),
    watchedAt: timestamp("watched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("journal_rewatches_owner_history_idx").on(
      table.userId,
      table.anilistId,
      table.watchedAt,
      table.id
    ),
    check(
      "journal_rewatches_episode_range",
      sql`${table.episode} between 1 and 10000`
    ),
  ]
)

export const journalBookmarks = pgTable(
  "journal_bookmarks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    anilistId: integer("anilist_id").notNull(),
    themeId: integer("theme_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.anilistId, table.themeId] }),
  ]
)
