import { strict as assert } from "node:assert"
import { test } from "node:test"
import { readdirSync } from "node:fs"
import { allSeasonSlugs } from "@/lib/season"
import { TIMEZONES } from "@/lib/timezones"
import { SITE_URL } from "./meta"
import { sitemapResponse, sitemapUrl, themeSitemapEntries } from "./sitemap"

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

const title = {
  id: 1,
  title: "First & Last",
  cover: "https://images.example/cover?a=1&b=2",
}
const noUpdates = async () => []

test("includes each curated static page and enumerable canonical URL exactly once", async () => {
  const response = await sitemapResponse(
    [Promise.resolve([title]), Promise.resolve([title])],
    async (ids) => {
      assert.deepEqual(ids, [1])
      return new Set(ids)
    },
    async () => [
      {
        id: "release",
        data: {
          pubDate: new Date("2026-01-01"),
          updatedDate: new Date("2026-02-02"),
        },
      },
    ]
  )
  assert.equal(response.status, 200)
  assert.match(response.headers.get("content-type") ?? "", /application\/xml/)
  assert.match(response.headers.get("cache-control") ?? "", /s-maxage=21600/)
  const xml = await response.text()
  const paths = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), ([, loc]) => {
    assert.equal(new URL(loc).origin, new URL(SITE_URL).origin)
    return new URL(loc).pathname
  })
  // New static pages should be included or explicitly classified. Dynamic
  // profiles and characters have no enumerable source in the sitemap catalog.
  const excluded = new Set([
    "/404",
    "/500",
    "/dev/break-ui",
    // Auth flows are noindex and only meaningful with a token or a session.
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/library",
    "/search",
    "/settings/profile",
    "/u/me",
  ])
  const staticPaths = readdirSync(new URL("../../pages/", import.meta.url), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((file) => /\.(astro|md)$/.test(file) && !file.includes("["))
    .map(
      (file) =>
        ("/" + file).replace(/\.(astro|md)$/, "").replace(/\/index$/, "") || "/"
    )
    .filter((path) => !excluded.has(path))
  assert.deepEqual(
    paths.sort(),
    [
      ...staticPaths,
      ...allSeasonSlugs().map((slug) => `/seasonal/${slug}`),
      ...TIMEZONES.map(({ slug }) => `/airing/${slug}`),
      "/updates/release",
      "/anime/1-first-last",
      "/anime/1-first-last/themes",
    ].sort()
  )
  assert.match(
    xml,
    /<image:loc>https:\/\/images.example\/cover\?a=1&amp;b=2<\/image:loc>/
  )
  assert.doesNotMatch(xml, /<image:(?:title|caption)>/)
  assert.match(xml, /release<\/loc><lastmod>2026-02-02T00:00:00.000Z/)
})

test("uses the best valid HTTP(S) cover and omits invalid images", async () => {
  const catalog = [
    { ...title, id: 1, coverExtraLarge: "/covers/first one.jpg" },
    {
      ...title,
      id: 2,
      coverExtraLarge: "https://[bad",
      coverLarge: "covers/second.jpg",
    },
    { ...title, id: 3, cover: "http://images.example/third.jpg" },
    {
      ...title,
      id: 4,
      coverExtraLarge: "javascript:alert(1)",
      coverLarge: "data:image/png;base64,AAA",
      cover: " ",
    },
  ]
  const response = await sitemapResponse(
    [Promise.resolve(catalog)],
    async () => new Set(),
    noUpdates
  )
  const xml = await response.text()
  assert.deepEqual(
    Array.from(
      xml.matchAll(/<image:loc>([^<]+)<\/image:loc>/g),
      (match) => match[1]
    ),
    [
      `${SITE_URL}/covers/first%20one.jpg`,
      `${SITE_URL}/covers/second.jpg`,
      "http://images.example/third.jpg",
    ]
  )
  const invalidCoverEntry = xml
    .split("</url>")
    .find((entry) => entry.includes("/4-first-last</loc>"))
  assert.ok(invalidCoverEntry)
  assert.doesNotMatch(invalidCoverEntry, /<image:/)
})

test("serves surviving catalog data without caching partial responses", async () => {
  for (const themeOutage of [false, true]) {
    const response = await sitemapResponse(
      themeOutage
        ? [Promise.resolve([title])]
        : [Promise.reject(new Error("catalog")), Promise.resolve([title])],
      async () => {
        if (themeOutage) throw new Error("themes")
        return new Set([1])
      },
      noUpdates
    )
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("cache-control"), "no-store")
    const xml = await response.text()
    assert.match(xml, /1-first-last<\/loc>/)
    assert.equal(xml.includes("1-first-last/themes</loc>"), !themeOutage)
  }
})

test("total catalog outage is retryable and skips remaining sources", async () => {
  const response = await sitemapResponse(
    [Promise.reject(new Error("catalog"))],
    () => assert.fail(),
    () => assert.fail()
  )
  assert.equal(response.status, 503)
  assert.equal(response.headers.get("cache-control"), "no-store")
  assert.equal(response.headers.get("retry-after"), "300")
})
