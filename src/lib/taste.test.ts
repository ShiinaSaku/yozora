import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { compareLibraries, computeTasteBreakdown } from "./taste"
import type { ShelfEntry } from "./api"
import type { Anime } from "./types/anime"

function anime(
  id: number,
  title: string,
  tags: string[],
  studios: string[]
): Anime {
  return {
    id,
    title,
    cover: `https://example.com/${id}.jpg`,
    accent: "#6d7cff",
    score: 8.4,
    year: 2025,
    format: id === 3 ? "MOVIE" : "TV",
    episodes: 12,
    tags,
    studios,
  }
}

function entry(anilistId: number, score: number | null): ShelfEntry {
  return {
    id: `entry-${anilistId}`,
    anilistId,
    status: "completed",
    progress: 12,
    totalEpisodes: 12,
    score,
  }
}

describe("taste analysis & comparison", () => {
  const animeMap = new Map<number, Anime>([
    [1, anime(1, "Frieren", ["Adventure", "Fantasy"], ["MADHOUSE"])],
    [2, anime(2, "Bocchi", ["Comedy", "Music"], ["CloverWorks"])],
    [3, anime(3, "Your Name", ["Drama", "Fantasy"], ["CoMix Wave"])],
    [4, anime(4, "Dandadan", ["Action", "Comedy"], ["Science SARU"])],
  ])

  test("computeTasteBreakdown ranks tags, studios, and formats accurately", () => {
    const breakdown = computeTasteBreakdown(
      [entry(1, 90), entry(2, 80), entry(3, 100)],
      animeMap
    )

    assert.equal(breakdown.scoredCount, 3)
    assert.deepEqual(breakdown.topTags[0], {
      name: "Fantasy",
      count: 2,
      meanScore: 9.5,
    })
    assert.equal(breakdown.topStudios[0]?.name, "CloverWorks")
    assert.deepEqual(breakdown.formats[0], {
      format: "TV",
      count: 2,
      percent: 67,
    })
  })

  test("a zero rating is included but a missing rating is not", () => {
    const breakdown = computeTasteBreakdown(
      [entry(1, 0), entry(3, null)],
      animeMap
    )
    assert.equal(breakdown.scoredCount, 1)
    assert.equal(
      breakdown.topTags.find((tag) => tag.name === "Fantasy")?.meanScore,
      0
    )
    const result = compareLibraries([entry(1, 0)], [entry(1, 100)], animeMap)
    assert.equal(result.disagreements[0]?.delta, 100)
  })

  test("compareLibraries calculates affinity, agreements, splits, and picks", () => {
    const primary = [entry(1, 90), entry(2, 50)]
    const other = [entry(1, 90), entry(2, 90), entry(4, 95)]

    const cmp = compareLibraries(primary, other, animeMap)
    assert.equal(cmp.sharedCount, 2)
    assert.equal(cmp.affinityPercent, 72)
    assert.deepEqual(
      cmp.agreements.map((a) => a.anime.title),
      ["Frieren"]
    )
    assert.deepEqual(
      cmp.disagreements.map((d) => d.anime.title),
      ["Bocchi"]
    )
    assert.deepEqual(
      cmp.recommendations.map((r) => r.anime.title),
      ["Dandadan"]
    )
  })
})
