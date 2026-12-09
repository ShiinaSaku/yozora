import { and, asc, desc, eq, isNotNull, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  journalBookmarks,
  journalEpisodes,
  journalRewatches,
} from "@/lib/db/journal-schema"
import type { JournalSummary } from "@/lib/journal"
import type { JournalMutation } from "./journal-input"

const HISTORY_PAGE_SIZE = 20

export async function getJournalSummary(
  userId: string,
  anilistId: number,
  page: number
): Promise<JournalSummary> {
  const [episodes, rewatches, bookmarks] = await Promise.all([
    db
      .select({
        episode: journalEpisodes.episode,
        hasNote: sql<boolean>`${journalEpisodes.note} is not null`,
        favorite: journalEpisodes.favorite,
      })
      .from(journalEpisodes)
      .where(
        and(
          eq(journalEpisodes.userId, userId),
          eq(journalEpisodes.anilistId, anilistId),
          or(
            isNotNull(journalEpisodes.note),
            eq(journalEpisodes.favorite, true)
          )
        )
      )
      .orderBy(asc(journalEpisodes.episode)),
    db
      .select({
        id: journalRewatches.id,
        episode: journalRewatches.episode,
        watchedAt: journalRewatches.watchedAt,
      })
      .from(journalRewatches)
      .where(
        and(
          eq(journalRewatches.userId, userId),
          eq(journalRewatches.anilistId, anilistId)
        )
      )
      .orderBy(desc(journalRewatches.watchedAt), desc(journalRewatches.id))
      .limit(HISTORY_PAGE_SIZE + 1)
      .offset(page * HISTORY_PAGE_SIZE),
    db
      .select({ themeId: journalBookmarks.themeId })
      .from(journalBookmarks)
      .where(
        and(
          eq(journalBookmarks.userId, userId),
          eq(journalBookmarks.anilistId, anilistId)
        )
      ),
  ])
  return {
    episodes,
    rewatches: rewatches
      .slice(0, HISTORY_PAGE_SIZE)
      .map(({ id, episode, watchedAt }) => ({
        id,
        episode,
        watchedAt: watchedAt.toISOString(),
      })),
    bookmarkedThemeIds: bookmarks.map(({ themeId }) => themeId),
    hasOlderRewatches: rewatches.length > HISTORY_PAGE_SIZE,
  }
}

export async function getJournalNote(
  userId: string,
  anilistId: number,
  episode: number
): Promise<{ note: string | null }> {
  const [result] = await db
    .select({ note: journalEpisodes.note })
    .from(journalEpisodes)
    .where(
      and(
        eq(journalEpisodes.userId, userId),
        eq(journalEpisodes.anilistId, anilistId),
        eq(journalEpisodes.episode, episode)
      )
    )
    .limit(1)
  return result ?? { note: null }
}

export async function updateJournal(
  userId: string,
  anilistId: number,
  mutation: JournalMutation
): Promise<void> {
  const owner = { userId, anilistId }
  switch (mutation.kind) {
    case "note":
    case "favorite": {
      const fields =
        mutation.kind === "note"
          ? { note: mutation.note || null }
          : { favorite: mutation.favorite }
      await db
        .insert(journalEpisodes)
        .values({ ...owner, episode: mutation.episode, ...fields })
        .onConflictDoUpdate({
          target: [
            journalEpisodes.userId,
            journalEpisodes.anilistId,
            journalEpisodes.episode,
          ],
          set: fields,
        })
      break
    }
    case "rewatch":
      await db
        .insert(journalRewatches)
        .values({ ...owner, episode: mutation.episode })
      break
    case "removeRewatch":
      await db
        .delete(journalRewatches)
        .where(
          and(
            eq(journalRewatches.userId, userId),
            eq(journalRewatches.anilistId, anilistId),
            eq(journalRewatches.id, mutation.id)
          )
        )
      break
    case "bookmark":
      if (mutation.saved) {
        await db
          .insert(journalBookmarks)
          .values({ ...owner, themeId: mutation.themeId })
          .onConflictDoNothing()
      } else {
        await db
          .delete(journalBookmarks)
          .where(
            and(
              eq(journalBookmarks.userId, userId),
              eq(journalBookmarks.anilistId, anilistId),
              eq(journalBookmarks.themeId, mutation.themeId)
            )
          )
      }
  }
}
