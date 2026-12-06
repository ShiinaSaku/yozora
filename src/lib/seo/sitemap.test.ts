import { strict as assert } from "node:assert"
import { test } from "node:test"
import { sitemapUrl, themeSitemapEntries } from "./sitemap"

test("only emits lastmod for a known content date", () => {
  assert.doesNotMatch(sitemapUrl("/privacy", "yearly", "0.2"), /lastmod/)
  assert.match(
    sitemapUrl("/updates/test", "monthly", "0.7", new Date("2026-12-01")),
    /<lastmod>2026-12-01T00:00:00.000Z<\/lastmod>/
  )
})

test("only includes theme pages confirmed for current catalog candidates", () => {
  const entries = themeSitemapEntries(
    [
      { id: 1, title: "First" },
      { id: 2, title: "Second" },
    ],
    new Set([2, 3])
  )
  assert.equal(entries.length, 1)
  assert.match(entries[0], /\/anime\/2-second\/themes<\/loc>/)
  assert.doesNotMatch(entries[0], /lastmod/)
})
