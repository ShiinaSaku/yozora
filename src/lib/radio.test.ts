import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { buildRadioQueue } from "./radio"
import type { Anime, AnimeThemesResponse } from "@/lib/types/anime"

function makeAnime(id: number, title: string): Anime {
  return {
    id,
    title,
    cover: `https://example.com/${id}.jpg`,
    coverLarge: `https://example.com/${id}-lg.jpg`,
    coverExtraLarge: `https://example.com/${id}-xl.jpg`,
    accent: "#6d7cff",
    score: 8.5,
    year: 2026,
    format: "TV",
    status: "RELEASING",
    episodes: 12,
    tags: ["Action"],
  }
}

describe("buildRadioQueue", () => {
  test("interleaves OP and ED tracks round-robin across shows", () => {
    const animeA = makeAnime(101, "Frieren")
    const animeB = makeAnime(202, "Dandadan")

    const map = new Map<number, AnimeThemesResponse>([
      [
        101,
        {
          animeId: 101,
          themes: [
            {
              id: 1,
              type: "ED",
              sequence: 1,
              slug: "ED1",
              title: "Anytime Anywhere",
              artists: ["milet"],
              entries: [
                {
                  version: 1,
                  nsfw: false,
                  spoiler: false,
                  video: {
                    id: 11,
                    link: "https://v.animethemes.moe/frieren-ed1.webm",
                    resolution: 1080,
                    size: null,
                    tags: null,
                    nc: true,
                    subbed: false,
                    lyrics: false,
                    source: null,
                    audio: {
                      link: "https://a.animethemes.moe/frieren-ed1.ogg",
                      mimetype: "audio/ogg",
                      size: 1000,
                    },
                  },
                  videos: [],
                },
              ],
            },
            {
              id: 2,
              type: "OP",
              sequence: 1,
              slug: "OP1",
              title: "Yusha",
              artists: ["YOASOBI"],
              entries: [
                {
                  version: 1,
                  nsfw: false,
                  spoiler: false,
                  video: {
                    id: 12,
                    link: "https://v.animethemes.moe/frieren-op1.webm",
                    resolution: 1080,
                    size: null,
                    tags: null,
                    nc: true,
                    subbed: false,
                    lyrics: false,
                    source: null,
                  },
                  videos: [],
                },
              ],
            },
          ],
        },
      ],
      [
        202,
        {
          animeId: 202,
          themes: [
            {
              id: 3,
              type: "OP",
              sequence: 1,
              slug: "OP1",
              title: "Otonoke",
              artists: ["Creepy Nuts"],
              entries: [
                {
                  version: 1,
                  nsfw: false,
                  spoiler: false,
                  video: {
                    id: 21,
                    link: "https://v.animethemes.moe/dandadan-op1.webm",
                    resolution: 1080,
                    size: null,
                    tags: null,
                    nc: true,
                    subbed: false,
                    lyrics: false,
                    source: null,
                  },
                  videos: [],
                },
              ],
            },
          ],
        },
      ],
    ])

    const queue = buildRadioQueue([animeA, animeB], map, 2)
    assert.deepEqual(
      queue.map((item) => item.theme.title),
      ["Yusha", "Otonoke", "Anytime Anywhere"]
    )
    assert.equal(
      queue[2]?.audioUrl,
      "https://a.animethemes.moe/frieren-ed1.ogg"
    )
  })
})
