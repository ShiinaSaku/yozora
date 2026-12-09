import { describe, test } from "node:test"
import { strict as assert } from "node:assert"
import {
  formatRatingInput,
  parseRatingInput,
  ratingScales,
  type RatingScale,
} from "./rating"

const scales = Object.keys(ratingScales) as RatingScale[]

describe("rating scales", () => {
  test("round-trips every canonical score on every scale without conversion loss", () => {
    for (const scale of scales) {
      for (let score = 0; score <= 100; score++) {
        assert.equal(
          parseRatingInput(formatRatingInput(score, scale), scale),
          score
        )
      }
    }
  })

  test("distinguishes blank from a literal zero", () => {
    for (const scale of scales) {
      assert.equal(parseRatingInput(" ", scale), null)
      assert.equal(parseRatingInput("0", scale), 0)
      assert.equal(formatRatingInput(null, scale), "")
    }
  })

  test("rejects malformed, out-of-range, or over-precise input", () => {
    for (const value of ["-1", "10.1", "8.55", "1e0", "Infinity", "0x5"]) {
      assert.equal(parseRatingInput(value, "ten"), undefined)
    }
    assert.equal(parseRatingInput("4.26", "five"), undefined)
    assert.equal(parseRatingInput("85.5", "hundred"), undefined)
  })
})
