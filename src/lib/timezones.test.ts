import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import {
  dateKeyInZone,
  dayLabelInZone,
  getTimezone,
  offsetLabel,
  timeLabelInZone,
} from "./timezones"

/** Epoch seconds for an ISO instant. */
const at = (iso: string) => Math.floor(Date.parse(iso) / 1000)

describe("timezone formatting", () => {
  test("formats the same instant differently per zone", () => {
    const instant = at("2026-11-28T16:23:00Z")

    assert.equal(timeLabelInZone(instant, "Asia/Kolkata"), "21:53")
    assert.equal(timeLabelInZone(instant, "UTC"), "16:23")
    assert.equal(timeLabelInZone(instant, "America/Los_Angeles"), "08:23")
    assert.equal(dayLabelInZone(instant, "Asia/Kolkata"), "Sat 28 Nov")
  })

  test("groups across midnight by the zone's calendar date", () => {
    // 18:30 UTC is already the next day in Tokyo, still the same day in LA.
    const instant = at("2026-11-28T18:30:00Z")

    assert.equal(dateKeyInZone(instant, "Asia/Tokyo"), "2026-11-29")
    assert.equal(dateKeyInZone(instant, "Asia/Kolkata"), "2026-11-29")
    assert.equal(dateKeyInZone(instant, "America/Los_Angeles"), "2026-11-28")
    assert.equal(dateKeyInZone(instant, "UTC"), "2026-11-28")
  })
})

describe("daylight saving transitions", () => {
  test("US spring-forward skips 02:00 local", () => {
    // 2026-03-08 02:00 EST becomes 03:00 EDT.
    assert.equal(
      timeLabelInZone(at("2026-03-08T06:59:00Z"), "America/New_York"),
      "01:59"
    )
    assert.equal(
      timeLabelInZone(at("2026-03-08T07:00:00Z"), "America/New_York"),
      "03:00"
    )
    assert.equal(
      dateKeyInZone(at("2026-03-08T07:00:00Z"), "America/New_York"),
      "2026-03-08"
    )
  })

  test("offset label follows the seasonal offset", () => {
    const winter = new Date("2026-01-15T00:00:00Z")
    const summer = new Date("2026-07-15T00:00:00Z")

    assert.equal(offsetLabel("America/New_York", winter), "UTC-05:00")
    assert.equal(offsetLabel("America/New_York", summer), "UTC-04:00")
    assert.equal(offsetLabel("Asia/Kolkata", winter), "UTC+05:30")
    assert.equal(offsetLabel("UTC"), "UTC+00:00")
  })
})

describe("timezone lookup", () => {
  test("resolves known slugs and rejects unknown ones", () => {
    assert.equal(getTimezone("ist")?.zone, "Asia/Kolkata")
    assert.equal(getTimezone("utc")?.zone, "UTC")
    assert.equal(getTimezone("nope"), undefined)
  })
})
