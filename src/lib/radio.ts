import { pickBestThemeVideo } from "@/lib/themes/quality"
import type { Anime, AnimeTheme, AnimeThemesResponse } from "@/lib/types/anime"
import { getAnimeUrl } from "@/lib/utils/slug"

export type RadioStationId = "seasonal" | "trending" | "top" | "library"

export interface RadioStationMeta {
  id: RadioStationId
  label: string
  description: string
}

export const RADIO_STATIONS: RadioStationMeta[] = [
  {
    id: "seasonal",
    label: "Seasonal Hits",
    description: "Openings and endings from this season's broadcasts",
  },
  {
    id: "trending",
    label: "Trending Now",
    description: "What fans are streaming most right now",
  },
  {
    id: "top",
    label: "Top Classics",
    description: "Highest-rated iconic anime soundtracks",
  },
  {
    id: "library",
    label: "My Library",
    description: "Themes from your personal watching and favorite titles",
  },
]

export interface RadioTrack {
  key: string
  animeId: number
  animeTitle: string
  animeCover: string
  animeArtwork: string[]
  animeUrl: string
  theme: AnimeTheme
  videoUrl: string
  fallbackVideoUrls: string[]
  audioUrl?: string
}

function resolvePlayableMedia(theme: AnimeTheme) {
  const allVideos = theme.entries.flatMap((entry) => [
    ...(entry.videos ?? []),
    ...(entry.video ? [entry.video] : []),
  ])
  const best = pickBestThemeVideo(allVideos)
  if (!best?.link) return null

  const fallbackVideoUrls = Array.from(
    new Set(
      allVideos
        .filter((v) => Boolean(v.link) && v.link !== best.link)
        .sort((a, b) => (b.resolution ?? 0) - (a.resolution ?? 0))
        .map((candidate) => candidate.link)
    )
  )
  const audioUrl =
    best.audio?.link ??
    allVideos.find((candidate) => Boolean(candidate.audio?.link))?.audio?.link

  return {
    videoUrl: best.link,
    fallbackVideoUrls,
    audioUrl,
  }
}

/**
 * Turn an anime list + AnimeThemes map into a diverse radio queue by picking
 * round-robin across shows first (`maxPerAnime` defaults to 2) so consecutive
 * tracks showcase different anime rather than clustering one long-running show.
 */
export function buildRadioQueue(
  animeList: Anime[],
  themesByAnimeId: Map<number, AnimeThemesResponse>,
  maxPerAnime = 2
): RadioTrack[] {
  const perShowQueues: RadioTrack[][] = []

  for (const anime of animeList) {
    const themeData = themesByAnimeId.get(anime.id)
    if (!themeData || themeData.themes.length === 0) continue

    const sortedThemes = [...themeData.themes].sort((a, b) => {
      if (a.type !== b.type) {
        if (a.type === "OP") return -1
        if (b.type === "OP") return 1
      }
      return (a.sequence ?? 99) - (b.sequence ?? 99)
    })

    const cover =
      anime.coverExtraLarge ||
      anime.coverLarge ||
      anime.coverMedium ||
      anime.cover
    const artwork = [
      anime.bannerAvif,
      anime.banner,
      anime.coverExtraLarge,
      cover,
    ].filter((value): value is string => Boolean(value))

    const tracks: RadioTrack[] = []
    for (const theme of sortedThemes) {
      const media = resolvePlayableMedia(theme)
      if (!media) continue

      tracks.push({
        key: `${anime.id}-${theme.id}`,
        animeId: anime.id,
        animeTitle: anime.title,
        animeCover: cover,
        animeArtwork: artwork,
        animeUrl: getAnimeUrl(anime),
        theme,
        videoUrl: media.videoUrl,
        fallbackVideoUrls: media.fallbackVideoUrls,
        audioUrl: media.audioUrl,
      })

      if (tracks.length >= maxPerAnime) break
    }

    if (tracks.length > 0) perShowQueues.push(tracks)
  }

  const interleaved: RadioTrack[] = []
  for (let round = 0; round < maxPerAnime; round++) {
    for (const showQueue of perShowQueues) {
      const item = showQueue[round]
      if (item) interleaved.push(item)
    }
  }

  return interleaved
}
