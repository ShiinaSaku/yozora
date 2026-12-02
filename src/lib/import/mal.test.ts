import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { parseMalExport } from "./mal"

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<myanimelist>
  <myinfo><user_name>tester</user_name></myinfo>
  <anime>
    <series_animedb_id>21</series_animedb_id>
    <series_title>One Piece</series_title>
    <my_watched_episodes>150</my_watched_episodes>
    <my_score>9</my_score>
    <my_status>Watching</my_status>
    <my_comments>Best &amp; longest voyage</my_comments>
  </anime>
  <anime>
    <series_animedb_id>5114</series_animedb_id>
    <series_title>Fullmetal Alchemist: Brotherhood</series_title>
    <my_watched_episodes>64</my_watched_episodes>
    <my_score>10</my_score>
    <my_status>Completed</my_status>
  </anime>
  <anime>
    <series_animedb_id>1</series_animedb_id>
    <series_title>Cowboy Bebop</series_title>
    <my_watched_episodes>0</my_watched_episodes>
    <my_score>0</my_score>
    <my_status>Plan to Watch</my_status>
  </anime>
  <anime>
    <series_animedb_id>2</series_animedb_id>
    <series_title>On hold show</series_title>
    <my_watched_episodes>3</my_watched_episodes>
    <my_status>On-Hold</my_status>
  </anime>
  <anime>
    <series_animedb_id>3</series_animedb_id>
    <series_title>Dropped show</series_title>
    <my_status>Dropped</my_status>
  </anime>
</myanimelist>`

describe("parseMalExport", () => {
  test("reads every anime block", () => {
    assert.equal(parseMalExport(SAMPLE).length, 5)
  })

  test("maps MAL statuses onto Yozora's vocabulary", () => {
    const byId = new Map(parseMalExport(SAMPLE).map((e) => [e.malId, e]))
    assert.equal(byId.get(21)?.status, "watching")
    assert.equal(byId.get(5114)?.status, "completed")
    assert.equal(byId.get(1)?.status, "planning")
    // "On-Hold" is the odd one out — it becomes paused, not planning.
    assert.equal(byId.get(2)?.status, "paused")
    assert.equal(byId.get(3)?.status, "dropped")
  })

  test("converts 1-10 scores to the 0-100 column", () => {
    const byId = new Map(parseMalExport(SAMPLE).map((e) => [e.malId, e]))
    assert.equal(byId.get(21)?.score, 90)
    assert.equal(byId.get(5114)?.score, 100)
    // Unrated is 0 in MAL and must become null, not a real score of zero.
    assert.equal(byId.get(1)?.score, null)
  })

  test("decodes entities in notes", () => {
    assert.equal(parseMalExport(SAMPLE)[0].notes, "Best & longest voyage")
  })

  test("missing episode counts default to zero, never NaN", () => {
    const dropped = parseMalExport(SAMPLE).find((e) => e.malId === 3)
    assert.equal(dropped?.progress, 0)
  })

  test("rejects a file that is not a MAL export", () => {
    assert.throws(() => parseMalExport("<html><body>nope</body></html>"))
  })

  test("rejects the manga export instead of importing nothing silently", () => {
    // A real manga export has <manga> blocks and an <myanimelist> root, so the
    // "no anime entries" guard is what has to catch it.
    assert.throws(
      () =>
        parseMalExport(
          "<myanimelist><manga><series_mangadb_id>1</series_mangadb_id></manga></myanimelist>"
        ),
      /anime/i
    )
  })
})
