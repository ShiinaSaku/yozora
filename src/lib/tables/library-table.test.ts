import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import {
  buildLibraryTableRows,
  createHeadlessLibraryTable,
  parseLibrarySortParam,
  serializeLibrarySortParam,
} from "./library-table"
import type { ShelfEntry } from "@/lib/api"
import type { Anime } from "@/lib/types/anime"

function makeAnime(id: number, title: string): Anime {
  return {
    id,
    title,
    cover: `https://example.com/${id}.jpg`,
    accent: "#6d7cff",
    score: 8.2,
    year: 2025,
    format: "TV",
    episodes: 12,
    tags: ["Drama"],
  }
}

function makeEntry(
  anilistId: number,
  status: ShelfEntry["status"],
  progress: number,
  score: number | null
): ShelfEntry {
  return {
    id: `entry-${anilistId}`,
    anilistId,
    status,
    progress,
    totalEpisodes: 12,
    score,
  }
}

describe("library TanStack Table v9 core pipeline", () => {
  const animeMap = new Map<number, Anime>([
    [1, makeAnime(1, "Frieren")],
    [2, makeAnime(2, "Bocchi the Rock!")],
    [3, makeAnime(3, "Dandadan")],
  ])

  const entries = [
    makeEntry(1, "completed", 12, 95),
    makeEntry(2, "watching", 6, 85),
    makeEntry(3, "planning", 0, null),
  ]

  test("filters, sorts, and serializes URL sort params cleanly", () => {
    const rows = buildLibraryTableRows(entries, animeMap)
    assert.equal(rows.length, 3)

    const table = createHeadlessLibraryTable({
      data: rows,
      sorting: [{ id: "score", desc: true }],
      pageSize: 2,
    })

    const sortedTitles = table
      .getSortedRowModel()
      .rows.map((row) => row.original.title)
    assert.deepEqual(sortedTitles, ["Frieren", "Bocchi the Rock!", "Dandadan"])

    const pageRows = table.getRowModel().rows.map((row) => row.original.title)
    assert.deepEqual(pageRows, ["Frieren", "Bocchi the Rock!"])

    table.setGlobalFilter("bocchi")
    assert.deepEqual(
      table.getFilteredRowModel().rows.map((r) => r.original.title),
      ["Bocchi the Rock!"]
    )

    assert.equal(
      serializeLibrarySortParam([{ id: "score", desc: true }]),
      "score.desc"
    )
    assert.deepEqual(parseLibrarySortParam("title.asc"), [
      { id: "title", desc: false },
    ])
    assert.deepEqual(parseLibrarySortParam("unknown.asc"), [])
  })
})
