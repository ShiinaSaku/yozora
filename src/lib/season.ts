/**
 * Broadcast-season helpers.
 *
 * Seasons are the backbone of anime search demand ("winter 2027 anime"), so the
 * site exposes one evergreen URL per season (`/seasonal/winter-2027`) instead of
 * a single page whose content is replaced four times a year.
 */
const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"] as const

export type Season = (typeof SEASONS)[number]

const SEASON_LABELS: Record<Season, string> = {
  WINTER: "Winter",
  SPRING: "Spring",
  SUMMER: "Summer",
  FALL: "Fall",
}

const FIRST_ARCHIVE_YEAR = 2014

function isSeason(value: string): value is Season {
  return (SEASONS as readonly string[]).includes(value.toUpperCase())
}

/** The season a given instant belongs to (UTC months, matching AniList). */
export function seasonForDate(date: Date = new Date()): {
  season: Season
  year: number
} {
  const month = date.getUTCMonth() + 1
  const year = date.getUTCFullYear()
  const season = SEASONS[Math.floor((month - 1) / 3)]
  return { season, year }
}

export function seasonSlug(season: Season, year: number): string {
  return `${season.toLowerCase()}-${year}`
}

export function parseSeasonSlug(
  slug: string
): { season: Season; year: number } | null {
  const match = /^([a-z]+)-(\d{4})$/.exec(slug.toLowerCase())
  if (!match) return null

  const season = match[1].toUpperCase()
  const year = Number.parseInt(match[2], 10)
  if (!isSeason(season)) return null
  if (year < FIRST_ARCHIVE_YEAR || year > new Date().getUTCFullYear() + 2) {
    return null
  }

  return { season, year }
}

export function seasonLabel(season: Season, year: number): string {
  return `${SEASON_LABELS[season]} ${year}`
}

/** Previous/next season, rolling over the year boundary. */
export function shiftSeason(
  season: Season,
  year: number,
  delta: 1 | -1
): { season: Season; year: number } {
  const index = SEASONS.indexOf(season) + delta
  if (index < 0) return { season: "FALL", year: year - 1 }
  if (index > SEASONS.length - 1) return { season: "WINTER", year: year + 1 }
  return { season: SEASONS[index], year }
}

export interface SeasonRef {
  season: Season
  year: number
  slug: string
  label: string
  isCurrent: boolean
  isFuture: boolean
}

export function seasonRef(
  season: Season,
  year: number,
  now: { season: Season; year: number } = seasonForDate()
): SeasonRef {
  const current = season === now.season && year === now.year
  const index = year * 4 + SEASONS.indexOf(season)
  const nowIndex = now.year * 4 + SEASONS.indexOf(now.season)

  return {
    season,
    year,
    slug: seasonSlug(season, year),
    label: seasonLabel(season, year),
    isCurrent: current,
    isFuture: index > nowIndex,
  }
}

/** Seasons from `fromYear` up to the current one plus `future` seasons. */
export function recentSeasons(
  count = 12,
  future = 2,
  now: { season: Season; year: number } = seasonForDate()
): SeasonRef[] {
  const refs: SeasonRef[] = []
  let cursor = now
  for (let i = 0; i < future; i++) {
    cursor = shiftSeason(cursor.season, cursor.year, 1)
  }
  // Start `future` seasons ahead, then walk backwards.
  for (let i = 0; i < count; i++) {
    refs.push(seasonRef(cursor.season, cursor.year, now))
    cursor = shiftSeason(cursor.season, cursor.year, -1)
  }
  return refs
}

/** Every archive slug from `FIRST_ARCHIVE_YEAR` to next year. */
export function allSeasonSlugs(): string[] {
  const currentYear = new Date().getUTCFullYear()
  const slugs: string[] = []
  for (let year = FIRST_ARCHIVE_YEAR; year <= currentYear + 1; year++) {
    for (const season of SEASONS) slugs.push(seasonSlug(season, year))
  }
  return slugs
}
