import { strict as assert } from "node:assert"
import { test } from "node:test"
import {
  MAX_TRACKED_EPISODES,
  projectEpisodeProgress,
} from "./episode-progress"
import { upsertEntrySchema } from "./entries"

const watchedAt = new Date("2025-01-10T10:00:00Z")

function watchedEpisodes(records: ReturnType<typeof projectEpisodeProgress>) {
  return records
    .filter((record) => record.watched)
    .map(({ episode }) => episode)
}

test("aggregate-only progress is shown as watched with no fabricated dates", () => {
  const records = projectEpisodeProgress(3, 5, [])

  assert.deepEqual(watchedEpisodes(records), [1, 2, 3])
  assert.equal(records.length, 5)
  assert.equal(records[0]?.watchedAt, null)
})

test("imported excess fills the earliest gaps without flattening sparse diary notes", () => {
  const records = projectEpisodeProgress(4, 5, [
    { episode: 2, watchedAt, note: "The reveal" },
    { episode: 8, watchedAt, note: "A rewatch" },
  ])

  assert.deepEqual(watchedEpisodes(records), [1, 2, 3, 8])
  assert.deepEqual(records[7], {
    episode: 8,
    watched: true,
    watchedAt: "2025-01-10T10:00:00.000Z",
    note: "A rewatch",
  })
})

test("an old aggregate count lower than the actual rows does not hide diary marks", () => {
  const records = projectEpisodeProgress(1, 0, [
    { episode: 2, watchedAt, note: null },
    { episode: 8, watchedAt, note: null },
  ])

  assert.deepEqual(watchedEpisodes(records), [2, 8])
})

test("oversized legacy counts are bounded when building the diary response", () => {
  const records = projectEpisodeProgress(2_000_000_000, 0, [])

  assert.equal(records.length, MAX_TRACKED_EPISODES)
  assert.equal(records.at(-1)?.watched, true)
})

test("the shared save schema keeps omitted fields distinct from explicit false and zero", () => {
  const base = { anilistId: 11, status: "watching" } as const
  const metadata = upsertEntrySchema.parse(base)
  assert.equal(metadata.private, undefined)
  assert.equal(metadata.progress, undefined)

  const changes = upsertEntrySchema.parse({
    ...base,
    private: false,
    progress: 0,
  })
  assert.equal(changes.private, false)
  assert.equal(changes.progress, 0)
  assert.equal(
    upsertEntrySchema.parse({ ...base, private: true }).private,
    true
  )
})
