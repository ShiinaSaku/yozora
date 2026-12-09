import { strict as assert } from "node:assert"
import { test } from "node:test"
import { countdownParts, watchAiringClock } from "./airing-clock"
import { formatCountdownRemaining } from "./date"

const cases: [number, number[], string][] = [
  [-1, [0, 0, 0, 0], "Aired"],
  [0, [0, 0, 0, 0], "Aired"],
  [0.01, [0, 0, 0, 1], "1s left"],
  [59, [0, 0, 0, 59], "59s left"],
  [60, [0, 0, 1, 0], "1m left"],
  [3599, [0, 0, 59, 59], "59m left"],
  [3600, [0, 1, 0, 0], "1h 0m left"],
  [86399, [0, 23, 59, 59], "23h 59m left"],
  [86400, [1, 0, 0, 0], "1d 0h left"],
  [176461, [2, 1, 1, 1], "2d 1h left"],
]
for (const [seconds, values, compact] of cases) {
  test(`detail and compact countdowns at ${seconds} seconds`, () => {
    assert.deepEqual(
      countdownParts(seconds).map((part) => part.value),
      values
    )
    assert.equal(formatCountdownRemaining(seconds), compact)
  })
}

test("a resumed clock samples wall time immediately and stops on cleanup", () => {
  const visibility = Object.assign(new EventTarget(), { hidden: false })
  const originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    "document"
  )
  const originalNow = Date.now
  let milliseconds = 1999
  const samples: number[] = []
  let stop: (() => void) | undefined
  try {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: visibility,
    })
    Date.now = () => milliseconds
    stop = watchAiringClock((now) => samples.push(now))
    assert.deepEqual(samples, [1])
    visibility.hidden = true
    visibility.dispatchEvent(new Event("visibilitychange"))
    milliseconds = 98765
    assert.deepEqual(samples, [1])
    visibility.hidden = false
    visibility.dispatchEvent(new Event("visibilitychange"))
    assert.deepEqual(samples, [1, 98])
    stop()
    visibility.dispatchEvent(new Event("visibilitychange"))
    assert.deepEqual(samples, [1, 98])
  } finally {
    stop?.()
    Date.now = originalNow
    if (originalDocument)
      Object.defineProperty(globalThis, "document", originalDocument)
    else Reflect.deleteProperty(globalThis, "document")
  }
})
