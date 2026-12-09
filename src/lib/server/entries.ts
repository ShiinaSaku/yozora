import "zod/compile"
import { and, eq, lt, sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { animeEntries } from "@/lib/db/schema"
import {
  fillEpisodeProgress,
  lockProgressEntry,
  MAX_TRACKED_EPISODES,
  progressEntryFilter,
  syncEpisodeProgress,
  trimEpisodeCount,
} from "./episode-progress"

// Plain async library-entry operations. Auth is enforced by callers: Astro
// pages pass a `requireUserId`-resolved id, Actions resolve it from
// `context.locals.auth()` before invoking these functions.

const anilistIdSchema = z.compile(z.number().int().positive())

export const upsertEntrySchema = z.compile(
  z.object({
    anilistId: z.number().int().positive(),
    status: z.enum([
      "watching",
      "completed",
      "planning",
      "paused",
      "dropped",
      "rewatching",
    ]),
    progress: z.number().int().min(0).max(MAX_TRACKED_EPISODES).optional(),
    totalEpisodes: z.number().int().min(0).optional().nullable(),
    score: z.number().int().min(0).max(100).optional().nullable(),
    favorite: z.boolean().default(false),
    private: z.boolean().optional(),
    notes: z.string().max(1000).optional().nullable(),
  })
)

type UpsertEntryInput = z.input<typeof upsertEntrySchema>

/**
 * Fetch a single anime entry for a user.
 */
export async function getMyEntry(userId: string, rawAnilistId: number) {
  const anilistId = anilistIdSchema.parse(rawAnilistId)
  const [entry] = (await db
    .select()
    .from(animeEntries)
    .where(
      and(
        eq(animeEntries.userId, userId),
        eq(animeEntries.anilistId, anilistId)
      )
    )
    .limit(1)) as (typeof animeEntries.$inferSelect | undefined)[]

  return entry ?? null
}

/**
 * Upsert an anime entry in the user's library.
 */
export async function upsertEntry(userId: string, data: UpsertEntryInput) {
  const input = upsertEntrySchema.parse(data)
  const upsert = db
    .insert(animeEntries)
    .values({
      userId,
      anilistId: input.anilistId,
      status: input.status,
      totalEpisodes: input.totalEpisodes,
      score: input.score,
      favorite: input.favorite,
      private: input.private,
      notes: input.notes,
      startedAt: input.status === "watching" ? new Date() : undefined,
      completedAt: input.status === "completed" ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [animeEntries.userId, animeEntries.anilistId],
      set: {
        status: input.status,
        totalEpisodes: input.totalEpisodes,
        score: input.score,
        favorite: input.favorite,
        private: input.private,
        notes: input.notes,
        startedAt:
          input.status === "watching" || input.status === "rewatching"
            ? sql`coalesce(${animeEntries.startedAt}, now())`
            : undefined,
        completedAt: input.status === "completed" ? new Date() : null,
        updatedAt: new Date(),
      },
    })
    .returning()

  if (input.progress === undefined) {
    const [saved] = await upsert
    return saved
  }

  // The upsert locks the parent row. An explicit numeric edit sets the watched
  // count without flattening sparse marks or losing metadata on retained rows.
  const entry = progressEntryFilter(userId, input.anilistId)
  const [, , , [saved]] = await db.batch([
    upsert,
    fillEpisodeProgress(entry, { minimum: input.progress }),
    trimEpisodeCount(entry, input.progress),
    db
      .update(animeEntries)
      .set({ progress: input.progress })
      .where(entry)
      .returning(),
  ])
  return saved
}

/** Mark the earliest unwatched episode without changing existing marks. */
export async function incrementProgress(userId: string, rawAnilistId: number) {
  const anilistId = anilistIdSchema.parse(rawAnilistId)
  const entry = progressEntryFilter(userId, anilistId)
  const editable = and(entry, lt(animeEntries.progress, MAX_TRACKED_EPISODES))
  const [, , , [saved]] = await db.batch([
    db
      .insert(animeEntries)
      .values({
        userId,
        anilistId,
        status: "watching",
        startedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [animeEntries.userId, animeEntries.anilistId],
      }),
    lockProgressEntry(entry),
    fillEpisodeProgress(editable, { increment: 1 }),
    syncEpisodeProgress(editable, "increment"),
  ])
  if (!saved)
    throw new Error("Set progress below the episode tracking limit first")
  return saved
}

/**
 * Remove an anime entry from the user's library.
 */
export async function deleteEntry(userId: string, rawAnilistId: number) {
  const anilistId = anilistIdSchema.parse(rawAnilistId)
  await db
    .delete(animeEntries)
    .where(
      and(
        eq(animeEntries.userId, userId),
        eq(animeEntries.anilistId, anilistId)
      )
    )

  return { success: true }
}
