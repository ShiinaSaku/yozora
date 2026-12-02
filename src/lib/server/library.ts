import { desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { animeEntries } from "@/lib/db/schema"
import { getMultipleAnime } from "@/lib/catalog"
import { listMyCollections } from "@/lib/server/collections"

/**
 * Full library page data for a user: entries, the matching catalog rows, and the
 * user's collections.
 *
 * Collections come along because the library island renders them alongside the
 * shelves and would otherwise need a second round trip on every load.
 */
export async function getMyLibraryData(userId: string) {
  const [entries, collections] = await Promise.all([
    db
      .select()
      .from(animeEntries)
      .where(eq(animeEntries.userId, userId))
      .orderBy(desc(animeEntries.updatedAt)),
    listMyCollections(userId),
  ])

  const anime =
    entries.length > 0
      ? await getMultipleAnime(entries.map((entry) => entry.anilistId))
      : []

  return { entries, anime, collections }
}
