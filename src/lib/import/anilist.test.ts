import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { parseAniListUsername } from "./anilist"

describe("parseAniListUsername", () => {
  test("accepts plain handles and strips leading @", () => {
    assert.equal(parseAniListUsername("SakuShiina"), "SakuShiina")
    assert.equal(parseAniListUsername("  @SakuShiina  "), "SakuShiina")
  })

  test("extracts username from AniList profile and list URLs", () => {
    assert.equal(
      parseAniListUsername("https://anilist.co/user/SakuShiina"),
      "SakuShiina"
    )
    assert.equal(
      parseAniListUsername("https://anilist.co/user/SakuShiina/animelist"),
      "SakuShiina"
    )
    assert.equal(
      parseAniListUsername("anilist.co/user/SakuShiina/"),
      "SakuShiina"
    )
  })

  test("rejects empty strings, non-user URLs, and whitespace", () => {
    assert.equal(parseAniListUsername(""), "")
    assert.equal(parseAniListUsername("   "), "")
    assert.equal(parseAniListUsername("has spaces"), "")
    assert.equal(parseAniListUsername("https://anilist.co/anime/1"), "")
    assert.equal(parseAniListUsername("https://example.com/user/test"), "")
  })
})
