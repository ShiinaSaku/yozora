import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { buildAiringCalendarIcs } from "./ics"

describe("buildAiringCalendarIcs", () => {
  test("renders valid CRLF VCALENDAR with escaped and folded lines", () => {
    const ics = buildAiringCalendarIcs({
      calendarName: "Saku, Watching; Schedule",
      description: "Line 1\nLine 2",
      nowEpochSeconds: 1796544000,
      events: [
        {
          uid: "100-ep1@yozora.moe",
          episode: 4,
          airingAt: 1796550000,
          title:
            "A Very Long Anime Title With Commas, Semicolons; And Backslashes\\",
          url: "/anime/100-test",
          durationMinutes: 25,
        },
      ],
    })

    assert.equal(ics.startsWith("BEGIN:VCALENDAR\r\n"), true)
    assert.equal(ics.endsWith("END:VCALENDAR\r\n"), true)
    assert.equal(
      ics.includes("X-WR-CALNAME:Saku\\, Watching\\; Schedule\r\n"),
      true
    )
    assert.equal(ics.includes("DURATION:PT25M\r\n"), true)
    assert.equal(
      ics.includes("URL:https://yozora.moe/anime/100-test\r\n"),
      true
    )
    for (const line of ics.split("\r\n")) {
      assert.equal(line.length <= 75, true)
    }
  })

  test("renders empty calendar cleanly when no upcoming episodes match", () => {
    const ics = buildAiringCalendarIcs({
      calendarName: "Empty",
      description: "None",
      nowEpochSeconds: 1796544000,
      events: [],
    })

    assert.equal(ics.includes("BEGIN:VCALENDAR"), true)
    assert.equal(ics.includes("BEGIN:VEVENT"), false)
    assert.equal(ics.includes("END:VCALENDAR"), true)
  })
})
