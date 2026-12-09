import { strict as assert } from "node:assert"
import { test } from "node:test"
import { groupAnimeExternalLinks } from "./platforms"

function link(id: number, site: string, type?: string) {
  return { id, site, type, url: `https://example.com/${id}` }
}

test("only title-specific streaming links belong under Where to watch", () => {
  const info = link(1, "Netflix", "INFO")
  const regional = link(2, "Regional broadcaster", "STREAMING")
  const social = link(3, "YouTube", "SOCIAL")
  const music = link(4, "Spotify", "STREAMING")
  const official = link(5, "Official Site")
  const stream = link(6, "YouTube", "STREAMING")
  const themes = link(7, "AnimeThemes", "INFO")
  assert.deepEqual(
    groupAnimeExternalLinks([
      info,
      regional,
      social,
      music,
      official,
      stream,
      themes,
    ]),
    [
      { title: "Where to watch", links: [regional, stream] },
      {
        title: "Information, music & more",
        links: [info, social, music, official, themes],
      },
    ]
  )
})

test("missing links and empty sections are omitted", () => {
  assert.deepEqual(groupAnimeExternalLinks(), [])
  assert.deepEqual(groupAnimeExternalLinks([]), [])
  const untyped = link(1, "Crunchyroll")
  assert.deepEqual(groupAnimeExternalLinks([untyped]), [
    { title: "Information, music & more", links: [untyped] },
  ])
  const stream = link(2, "Crunchyroll", "STREAMING")
  assert.deepEqual(groupAnimeExternalLinks([stream]), [
    { title: "Where to watch", links: [stream] },
  ])
})
