import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { pickBestThemeVideo } from "./quality"

describe("pickBestThemeVideo", () => {
  test("prefers highest resolution over creditless lower-res variants", () => {
    const best = pickBestThemeVideo([
      {
        link: "https://v.animethemes.moe/OnePiece-OP1-NCDVD480.webm",
        resolution: 480,
        nc: true,
      },
      {
        link: "https://v.animethemes.moe/OnePiece-OP1.webm",
        resolution: 720,
        nc: false,
      },
    ])

    assert.equal(best?.resolution, 720)
    assert.equal(best?.link, "https://v.animethemes.moe/OnePiece-OP1.webm")
  })

  test("prefers 2160p / 1440p when higher than 1080p", () => {
    const best = pickBestThemeVideo([
      {
        link: "https://v.animethemes.moe/test-1080.webm",
        resolution: 1080,
        nc: true,
      },
      {
        link: "https://v.animethemes.moe/test-4k.webm",
        resolution: 2160,
        nc: false,
      },
    ])

    assert.equal(best?.resolution, 2160)
  })

  test("prefers creditless (nc) and clean text within the same resolution", () => {
    const best = pickBestThemeVideo([
      {
        link: "https://v.animethemes.moe/test-sub.webm",
        resolution: 1080,
        nc: true,
        subbed: true,
        lyrics: false,
      },
      {
        link: "https://v.animethemes.moe/test-nc.webm",
        resolution: 1080,
        nc: true,
        subbed: false,
        lyrics: false,
      },
    ])

    assert.equal(best?.link, "https://v.animethemes.moe/test-nc.webm")
  })
})
