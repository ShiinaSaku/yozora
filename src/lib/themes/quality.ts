interface RankableVideo {
  link: string
  resolution: number | null
  nc: boolean
  subbed?: boolean
  lyrics?: boolean
  size?: number | null
}

function scoreVideoQuality(v: RankableVideo): number {
  const res = v.resolution ?? 0
  const ncBonus = v.nc ? 10 : 0
  const cleanTextBonus = !v.subbed && !v.lyrics ? 4 : 0
  return res * 100 + ncBonus + cleanTextBonus
}

/**
 * Pick the highest-resolution stream available (e.g. 2160p > 1440p > 1080p >
 * 800p > 720p > 480p), breaking ties by creditless (`nc`), clean video
 * (unsubbed, no lyrics), and file size.
 */
export function pickBestThemeVideo<T extends RankableVideo>(
  videos: T[]
): T | null {
  const valid = videos.filter((v) => Boolean(v.link))
  if (valid.length === 0) return null

  return [...valid].sort((a, b) => {
    const scoreDiff = scoreVideoQuality(b) - scoreVideoQuality(a)
    if (scoreDiff !== 0) return scoreDiff
    return (b.size ?? 0) - (a.size ?? 0)
  })[0]!
}
