import { strict as assert } from "node:assert"
import { test } from "node:test"
import { safeAuthRedirect } from "./auth-redirect"

test("sign-in redirects preserve paths, query strings, and fragments", () => {
  assert.equal(
    safeAuthRedirect("/library?sort=score#list"),
    "/library?sort=score#list"
  )
})

test("sign-in redirects reject external destinations and ambiguous path normalization", () => {
  for (const input of [
    null,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/.//example.com",
    "/%2e//example.com",
    "/\texample.com",
  ]) {
    assert.equal(safeAuthRedirect(input), "/")
  }
})
