import { strict as assert } from "node:assert"
import { test } from "node:test"
import { readSeasonPages } from "./season-pages"

test("reads beyond the first 100 results and deduplicates page overlaps", async () => {
  const titles = await readSeasonPages(async (page) => ({
    media: Array.from({ length: 50 }, (_, i) => ({ id: (page - 1) * 49 + i })),
    pageInfo: { hasNextPage: page < 3 },
  }))
  assert.deepEqual(
    titles.map((t) => t.id),
    Array.from({ length: 148 }, (_, i) => i)
  )
})

test("propagates an unavailable later page instead of presenting partial results", async () => {
  await assert.rejects(
    readSeasonPages(async (page) => {
      if (page === 2) throw new Error("upstream unavailable")
      return { media: [{ id: 1 }], pageInfo: { hasNextPage: true } }
    }),
    /upstream unavailable/
  )
})
