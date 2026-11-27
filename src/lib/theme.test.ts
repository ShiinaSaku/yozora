import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { isThemeMode, resolveTheme } from "./theme"

describe("theme resolution", () => {
  test("explicit light/dark ignores the system preference", () => {
    assert.equal(resolveTheme("light", "dark"), "light")
    assert.equal(resolveTheme("dark", "light"), "dark")
  })

  test("system follows the system preference", () => {
    assert.equal(resolveTheme("system", "dark"), "dark")
    assert.equal(resolveTheme("system", "light"), "light")
  })

  test("only known modes are accepted", () => {
    assert.equal(isThemeMode("dark"), true)
    assert.equal(isThemeMode("light"), true)
    assert.equal(isThemeMode("system"), true)
    assert.equal(isThemeMode("solar"), false)
    assert.equal(isThemeMode(null), false)
    assert.equal(isThemeMode(undefined), false)
  })
})
