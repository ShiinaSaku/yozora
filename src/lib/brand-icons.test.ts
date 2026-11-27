import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { brandIcons } from "./brand-icons"
import { getPlatformInfo } from "@/components/icons/platform-badge"

/**
 * Guard rails for the hand-maintained marks: every icon must be a static,
 * id-free, self-contained SVG fragment so it can be rendered any number of
 * times at any size without duplicate ids, external requests or layout damage.
 */
const FORBIDDEN = [
  /<animate/i,
  /<script/i,
  /<defs/i,
  /<use/i,
  /\bid="/i,
  /url\(/i,
  /(?<![-\w])width=/i,
  /(?<![-\w])height=/i,
  /xlink:href/i,
]

describe("brand icon registry", () => {
  for (const [name, icon] of Object.entries(brandIcons)) {
    test(`${name} is static, self-contained and scalable`, () => {
      assert.match(
        icon.viewBox,
        /^0 0 [\d.]+ [\d.]+$/,
        "viewBox must be `0 0 <w> <h>`"
      )
      assert.ok(icon.body.trim().length > 0, "body must not be empty")
      for (const pattern of FORBIDDEN) {
        assert.doesNotMatch(icon.body, pattern, `matched ${pattern}`)
      }
      // Solid marks tint with the surrounding colour; the Telegram glyph is
      // the single intentional knock-out (white plane inside the blue circle).
      assert.match(icon.body, /currentColor/)
      assert.doesNotMatch(icon.body, /fill="#(?!fff)[0-9a-f]{3,8}"/i)
    })
  }
})

describe("platform mapping", () => {
  const cases: Array<[string, string]> = [
    ["Crunchyroll", "https://crunchyroll.com/x"],
    ["Netflix", "https://netflix.com/title/1"],
    ["Hulu", "https://hulu.com/x"],
    ["Prime Video", "https://primevideo.com/x"],
    ["Disney+", "https://disneyplus.com/x"],
    ["Max", "https://max.com/x"],
    ["YouTube", "https://youtube.com/watch?v=1"],
    ["Bilibili", "https://bilibili.com/x"],
    ["AniList", "https://anilist.co/anime/1"],
    ["MyAnimeList", "https://myanimelist.net/anime/1"],
    ["Kitsu", "https://kitsu.app/anime/1"],
    ["AnimeThemes", "https://animethemes.moe/anime/x"],
    ["X (Twitter)", "https://x.com/x"],
    ["Bluesky", "https://bsky.app/profile/x"],
    ["Threads", "https://threads.net/@x"],
    ["TikTok", "https://tiktok.com/@x"],
    ["Instagram", "https://instagram.com/x"],
    ["Spotify", "https://spotify.com/album/1"],
    ["Discord", "https://discord.gg/x"],
    ["Reddit", "https://reddit.com/r/x"],
    ["Facebook", "https://facebook.com/x"],
    ["LinkedIn", "https://linkedin.com/company/x"],
    ["WhatsApp", "https://wa.me/1"],
    ["Telegram", "https://t.me/x"],
  ]

  for (const [expected, url] of cases) {
    test(`${url} resolves to ${expected} with an icon`, () => {
      const info = getPlatformInfo(undefined, url)
      assert.equal(info.name, expected)
      assert.ok(info.icon, "curated platforms must have a brand mark")
    })
  }

  test("HIDIVE and unknown sites fall back to their own favicon", () => {
    const hidive = getPlatformInfo(undefined, "https://www.hidive.com/x")
    assert.equal(hidive.name, "HIDIVE")
    assert.equal(hidive.icon, null)
    assert.match(hidive.faviconUrl ?? "", /t3\.gstatic\.com\/faviconV2/)
    assert.match(hidive.faviconUrl ?? "", /hidive\.com/)

    const info = getPlatformInfo("Studio Site", "https://studio.example.com/x")
    assert.equal(info.icon, null)
    assert.match(info.faviconUrl ?? "", /t3\.gstatic\.com\/faviconV2/)
    assert.match(info.faviconUrl ?? "", /studio\.example\.com/)
  })
})
