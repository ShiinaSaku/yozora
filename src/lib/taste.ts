import type { ShelfEntry } from "@/lib/api"
import type { Anime } from "@/lib/types/anime"

interface TagAffinity {
  name: string
  count: number
  meanScore: number | null
}

interface StudioAffinity {
  name: string
  count: number
  meanScore: number | null
}

interface FormatCount {
  format: string
  count: number
  percent: number
}

interface TasteBreakdown {
  topTags: TagAffinity[]
  topStudios: StudioAffinity[]
  formats: FormatCount[]
  scoredCount: number
}

interface SharedTitleComparison {
  anime: Anime
  primaryScore: number | null
  otherScore: number | null
  delta: number | null
}

interface LibraryComparison {
  sharedCount: number
  affinityPercent: number | null
  agreements: SharedTitleComparison[]
  disagreements: SharedTitleComparison[]
  recommendations: Array<{ anime: Anime; otherScore: number }>
}

function finalizeMean(sum: number, count: number): number | null {
  if (count === 0) return null
  return Number((sum / count / 10).toFixed(1))
}

export function computeTasteBreakdown(
  entries: ShelfEntry[],
  animeMap: Map<number, Anime>
): TasteBreakdown {
  const tagStats = new Map<
    string,
    { count: number; scoreSum: number; scoreCount: number }
  >()
  const studioStats = new Map<
    string,
    { count: number; scoreSum: number; scoreCount: number }
  >()
  const formatCounts = new Map<string, number>()

  let scoredCount = 0
  let mappedCount = 0

  for (const entry of entries) {
    const anime = animeMap.get(entry.anilistId)
    if (!anime) continue
    mappedCount++

    const userScore = entry.score && entry.score > 0 ? entry.score : 0
    if (userScore > 0) scoredCount++

    if (anime.format) {
      formatCounts.set(anime.format, (formatCounts.get(anime.format) ?? 0) + 1)
    }

    for (const tag of anime.tags) {
      const bucket = tagStats.get(tag) ?? {
        count: 0,
        scoreSum: 0,
        scoreCount: 0,
      }
      bucket.count++
      if (userScore > 0) {
        bucket.scoreSum += userScore
        bucket.scoreCount++
      }
      tagStats.set(tag, bucket)
    }

    for (const studio of anime.studios ?? []) {
      const bucket = studioStats.get(studio) ?? {
        count: 0,
        scoreSum: 0,
        scoreCount: 0,
      }
      bucket.count++
      if (userScore > 0) {
        bucket.scoreSum += userScore
        bucket.scoreCount++
      }
      studioStats.set(studio, bucket)
    }
  }

  const topTags: TagAffinity[] = [...tagStats.entries()]
    .map(([name, stat]) => ({
      name,
      count: stat.count,
      meanScore: finalizeMean(stat.scoreSum, stat.scoreCount),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 6)

  const topStudios: StudioAffinity[] = [...studioStats.entries()]
    .map(([name, stat]) => ({
      name,
      count: stat.count,
      meanScore: finalizeMean(stat.scoreSum, stat.scoreCount),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5)

  const formats: FormatCount[] = [...formatCounts.entries()]
    .map(([format, count]) => ({
      format,
      count,
      percent: mappedCount > 0 ? Math.round((count / mappedCount) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)

  return {
    topTags,
    topStudios,
    formats,
    scoredCount,
  }
}

export function compareLibraries(
  primaryEntries: ShelfEntry[],
  otherEntries: ShelfEntry[],
  animeMap: Map<number, Anime>
): LibraryComparison {
  const primaryById = new Map(primaryEntries.map((e) => [e.anilistId, e]))
  const shared: SharedTitleComparison[] = []
  const recommendations: Array<{ anime: Anime; otherScore: number }> = []

  const absDiffs: number[] = []

  for (const other of otherEntries) {
    const anime = animeMap.get(other.anilistId)
    if (!anime) continue

    const primary = primaryById.get(other.anilistId)
    const otherScore = other.score && other.score > 0 ? other.score : null

    if (!primary) {
      if (otherScore !== null && otherScore >= 80) {
        recommendations.push({ anime, otherScore })
      }
      continue
    }

    const primaryScore =
      primary.score && primary.score > 0 ? primary.score : null
    const delta =
      primaryScore !== null && otherScore !== null
        ? Math.abs(primaryScore - otherScore)
        : null

    if (delta !== null) absDiffs.push(delta)
    shared.push({ anime, primaryScore, otherScore, delta })
  }

  let affinityPercent: number | null = null
  if (absDiffs.length > 0) {
    const avgDelta = absDiffs.reduce((sum, d) => sum + d, 0) / absDiffs.length
    affinityPercent = Math.max(
      0,
      Math.min(100, Math.round(100 - avgDelta * 1.4))
    )
  } else if (shared.length > 0 && primaryEntries.length > 0) {
    const unionSize = new Set([
      ...primaryEntries.map((e) => e.anilistId),
      ...otherEntries.map((e) => e.anilistId),
    ]).size
    affinityPercent = Math.min(
      100,
      Math.round((shared.length / Math.max(1, unionSize)) * 200)
    )
  }

  const agreements = shared
    .filter(
      (item) =>
        item.primaryScore !== null &&
        item.otherScore !== null &&
        item.primaryScore >= 80 &&
        item.otherScore >= 80 &&
        (item.delta ?? 99) <= 15
    )
    .sort(
      (a, b) =>
        (b.primaryScore ?? 0) +
        (b.otherScore ?? 0) -
        ((a.primaryScore ?? 0) + (a.otherScore ?? 0))
    )
    .slice(0, 4)

  const disagreements = shared
    .filter((item) => item.delta !== null && item.delta >= 20)
    .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))
    .slice(0, 4)

  recommendations.sort(
    (a, b) => b.otherScore - a.otherScore || b.anime.score - a.anime.score
  )

  return {
    sharedCount: shared.length,
    affinityPercent,
    agreements,
    disagreements,
    recommendations: recommendations.slice(0, 4),
  }
}
