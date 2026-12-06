import { desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { animeEntries } from "@/lib/db/schema"
import { getAnimeCollection, getMultipleAnime } from "@/lib/catalog"
import { getBatchAnimeThemes } from "@/lib/themes"
import {
  buildRadioQueue,
  type RadioStationId,
  type RadioTrack,
} from "@/lib/radio"
import type { Anime } from "@/lib/types/anime"

async function resolveStationAnime(
  station: RadioStationId,
  userId?: string | null
): Promise<Anime[]> {
  if (station === "library") {
    if (!userId) return []
    const rows = (await db
      .select({ anilistId: animeEntries.anilistId })
      .from(animeEntries)
      .where(eq(animeEntries.userId, userId))
      .orderBy(
        desc(animeEntries.favorite),
        desc(animeEntries.score),
        desc(animeEntries.updatedAt)
      )
      .limit(20)) as { anilistId: number }[]

    if (rows.length === 0) return []
    return getMultipleAnime(rows.map((row) => row.anilistId))
  }

  return getAnimeCollection(station)
}

export async function getRadioStationTracks(
  station: RadioStationId,
  userId?: string | null
): Promise<RadioTrack[]> {
  const animeList = (await resolveStationAnime(station, userId)).slice(0, 20)
  if (animeList.length === 0) return []

  const themesById = await getBatchAnimeThemes(
    animeList.map((anime) => anime.id)
  )
  return buildRadioQueue(animeList, themesById, 2)
}
