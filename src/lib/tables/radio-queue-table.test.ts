import { strict as assert } from "node:assert"
import { test } from "node:test"
import type { RadioTrack } from "@/lib/radio"
import {
  buildRadioQueueRows,
  createHeadlessRadioQueueTable,
} from "./radio-queue-table"

function makeTrack(
  key: string,
  title: string,
  animeTitle: string,
  type: "OP" | "ED" = "OP",
  sequence = 1
): RadioTrack {
  return {
    key,
    animeId: 1,
    animeTitle,
    animeUrl: "/anime/1",
    animeCover: "/favicon-512.png",
    animeArtwork: [],
    theme: {
      id: 1,
      slug: `${type}${sequence}`,
      type,
      sequence,
      title,
      artists: [],
      entries: [],
    },
    videoUrl: "https://example.test/video.webm",
    fallbackVideoUrls: [],
  }
}

test("radio queue table filters by title, anime, or slot and sorts cleanly", () => {
  const rows = buildRadioQueueRows([
    makeTrack("a", "Zzz Song", "Frieren", "OP", 1),
    makeTrack("b", "Aaa Song", "Witch Hat Atelier", "ED", 2),
  ])

  const filtered = createHeadlessRadioQueueTable({
    data: rows,
    globalFilter: "witch",
  })
  assert.deepEqual(
    filtered.getRowModel().rows.map((row) => row.original.key),
    ["b"]
  )

  const sorted = createHeadlessRadioQueueTable({
    data: rows,
    sorting: [{ id: "track", desc: false }],
  })
  assert.deepEqual(
    sorted.getRowModel().rows.map((row) => row.original.key),
    ["b", "a"]
  )
})
