import { animeEntries } from "@/lib/db/schema"
import type { Anime } from "@/lib/types/anime"

/**
 * Column subset of `anime_entries` needed to filter, sort, paginate, and
 * render shelf cards. Omits user notes, timestamps, and privacy flags so bulk
 * profile/library payloads stay small even for 1,000+ entry lists.
 */
export const shelfEntryColumns = {
  id: animeEntries.id,
  anilistId: animeEntries.anilistId,
  status: animeEntries.status,
  progress: animeEntries.progress,
  totalEpisodes: animeEntries.totalEpisodes,
  score: animeEntries.score,
}

/**
 * Strip card-unused catalog fields (synopses, banners, trailers, studios,
 * alternate title maps, airing schedules, popularity/popularity counters) from
 * bulk shelf payloads before Astro serializes them into HTML island props.
 */
export function toShelfAnime(anime: Anime): Anime {
  return {
    id: anime.id,
    title: anime.title,
    ...(anime.subtitle ? { subtitle: anime.subtitle } : {}),
    cover: anime.cover,
    ...(anime.coverMedium ? { coverMedium: anime.coverMedium } : {}),
    ...(anime.coverLarge ? { coverLarge: anime.coverLarge } : {}),
    ...(anime.coverExtraLarge
      ? { coverExtraLarge: anime.coverExtraLarge }
      : {}),
    ...(anime.coverAvifSrcSet
      ? { coverAvifSrcSet: anime.coverAvifSrcSet }
      : {}),
    ...(anime.coverWebpSrcSet
      ? { coverWebpSrcSet: anime.coverWebpSrcSet }
      : {}),
    accent: anime.accent,
    score: anime.score,
    year: anime.year,
    format: anime.format,
    ...(anime.episodes ? { episodes: anime.episodes } : {}),
    tags: anime.tags.slice(0, 4),
    ...(anime.studios?.length ? { studios: anime.studios.slice(0, 2) } : {}),
  }
}
