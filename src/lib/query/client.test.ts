import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { QueryClient } from "@tanstack/svelte-query"
import type { LibraryData } from "@/lib/api"
import {
  applyOptimisticIncrement,
  clearUserQueryCache,
  patchEntryInLibraryCache,
  queryKeys,
  removeEntryFromQueryCache,
} from "./client"

const sampleLibrary: LibraryData = {
  entries: [
    {
      id: "e1",
      anilistId: 101,
      status: "watching",
      progress: 11,
      totalEpisodes: 12,
      score: 85,
    },
    {
      id: "e2",
      anilistId: 202,
      status: "watching",
      progress: 4,
      totalEpisodes: null,
      score: null,
    },
  ],
  anime: [],
  collections: [],
}

describe("query client helpers", () => {
  test("applyOptimisticIncrement completes finite shows when reaching max episodes", () => {
    const next = applyOptimisticIncrement(sampleLibrary, 101)
    assert.equal(next?.entries[0]?.progress, 12)
    assert.equal(next?.entries[0]?.status, "completed")
    assert.equal(next?.entries[1]?.progress, 4)
  })

  test("applyOptimisticIncrement advances open-ended shows without changing status", () => {
    const next = applyOptimisticIncrement(sampleLibrary, 202)
    assert.equal(next?.entries[1]?.progress, 5)
    assert.equal(next?.entries[1]?.status, "watching")
  })

  test("patchEntryInLibraryCache updates existing entries and removeEntryFromQueryCache drops them", () => {
    const client = new QueryClient()
    client.setQueryData(queryKeys.library, sampleLibrary)

    patchEntryInLibraryCache(client, {
      id: "e1",
      anilistId: 101,
      status: "paused",
      progress: 8,
      totalEpisodes: 12,
      score: 90,
    })

    const patched = client.getQueryData<LibraryData>(queryKeys.library)
    assert.equal(patched?.entries[0]?.status, "paused")
    assert.equal(patched?.entries[0]?.progress, 8)

    removeEntryFromQueryCache(client, 101)
    const afterDelete = client.getQueryData<LibraryData>(queryKeys.library)
    assert.deepEqual(
      afterDelete?.entries.map((item) => item.anilistId),
      [202]
    )
  })

  test("clearUserQueryCache purges private user slices without affecting public trending", () => {
    const client = new QueryClient()
    client.setQueryData(queryKeys.library, sampleLibrary)
    client.setQueryData(queryKeys.entry(101), { id: "e1" })
    client.setQueryData(queryKeys.profileMe, { handle: "saku" })
    client.setQueryData(queryKeys.trending, [{ id: 1 }])

    clearUserQueryCache(client)

    assert.equal(client.getQueryData(queryKeys.library), undefined)
    assert.equal(client.getQueryData(queryKeys.entry(101)), undefined)
    assert.equal(client.getQueryData(queryKeys.profileMe), undefined)
    assert.deepEqual(client.getQueryData(queryKeys.trending), [{ id: 1 }])
  })
})
