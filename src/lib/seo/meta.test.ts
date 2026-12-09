import { pageTitle } from "./brand"
import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import {
  canonicalLinks,
  imagePreloadLink,
  PAGE_RIGHTS_URL,
  SOFTWARE_LICENSE_URL,
  SITE_URL,
} from "./meta"
import {
  generateAnimeJsonLd,
  generateDatasetJsonLd,
  generateSoftwareApplicationJsonLd,
  generateOrganizationJsonLd,
  generateWebSiteJsonLd,
  stringifyJsonLd,
} from "./json-ld"

describe("canonicalLinks", () => {
  test("includes canonical URL and page attribution link", () => {
    assert.deepEqual(canonicalLinks("/seasonal"), [
      { rel: "canonical", href: "https://yozora.moe/seasonal" },
      {
        rel: "license",
        href: `${SITE_URL}/terms#5-third-party-data-and-attribution`,
      },
    ])
  })
})

test("the software license does not apply to aggregated anime data", () => {
  assert.equal(
    generateSoftwareApplicationJsonLd().license,
    SOFTWARE_LICENSE_URL
  )
  const dataset = generateDatasetJsonLd()
  assert.equal(dataset.usageInfo, PAGE_RIGHTS_URL)
  assert.equal(Object.hasOwn(dataset, "license"), false)
})

test("site, app and publisher agree on the brand identity", () => {
  const organization = generateOrganizationJsonLd()
  const site = generateWebSiteJsonLd()
  for (const entity of [
    organization,
    site,
    generateSoftwareApplicationJsonLd(),
  ]) {
    assert.equal(entity.name, "Yozora")
    assert.equal(entity.alternateName, "よぞら")
  }
  assert.equal(organization.slogan, "Anime after dark.")
  assert.equal(site.publisher["@id"], organization["@id"])
})

test("titles normalize legacy suffixes without duplicating the brand", () => {
  assert.equal(pageTitle(), "Yozora (よぞら) — Anime after dark.")
  assert.equal(pageTitle(pageTitle()), pageTitle())
  for (const raw of [
    "Updates",
    "Updates | Yozora (よぞら)",
    "Updates | Yozora (夜空)",
    "Updates — Yozora | Yozora",
    "Updates | Yozora Anime",
  ]) {
    assert.equal(pageTitle(raw), "Updates | Yozora")
  }
  assert.equal(
    pageTitle("Inside Yozora’s catalog"),
    "Inside Yozora’s catalog | Yozora"
  )
})

test("script-like upstream text remains data when embedded in the head", () => {
  const value = { name: "</script><!--" }
  const encoded = stringifyJsonLd(value)
  assert.doesNotMatch(encoded, /</)
  assert.deepEqual(JSON.parse(encoded), value)
})

describe("generateAnimeJsonLd", () => {
  test("keeps trailer links without inventing an upload date", () => {
    const schema = generateAnimeJsonLd({
      id: 1,
      title: "Sample Anime",
      cover: "https://media.yozora.moe/c/1/sample-460.avif",
      accent: "#8b7cb8",
      score: 8.5,
      year: 2025,
      format: "TV",
      tags: ["Action"],
      trailer: {
        id: "dQw4w9WgXcQ\t",
        site: "youtube",
        thumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ\t/hqdefault.jpg",
      },
    })

    for (const key of [
      "countryOfOrigin",
      "isAccessibleForFree",
      "publisher",
      "inLanguage",
    ])
      assert.equal(Object.hasOwn(schema, key), false)
    assert.equal(schema.trailer?.["@type"], "VideoObject")
    assert.equal(Object.hasOwn(schema.trailer, "uploadDate"), false)
    assert.equal(
      schema.trailer?.embedUrl,
      "https://www.youtube.com/embed/dQw4w9WgXcQ"
    )
    assert.equal(
      schema.trailer?.thumbnailUrl,
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    )
  })
})

describe("imagePreloadLink", () => {
  test("prefers AVIF srcset and sets AVIF href", () => {
    const link = imagePreloadLink({
      src: "https://s4.anilist.co/cover.jpg",
      avifSrcSet:
        "https://media.yozora.moe/c/1/a-320.avif 320w, https://media.yozora.moe/c/1/a-640.avif 640w",
      sizes: "288px",
    })

    assert.deepEqual(link, {
      rel: "preload",
      as: "image",
      href: "https://media.yozora.moe/c/1/a-640.avif",
      type: "image/avif",
      imagesrcset:
        "https://media.yozora.moe/c/1/a-320.avif 320w, https://media.yozora.moe/c/1/a-640.avif 640w",
      imagesizes: "288px",
      fetchpriority: "high",
    })
  })

  test("prefers single AVIF banner URL over legacy banner", () => {
    const link = imagePreloadLink({
      src: "https://s4.anilist.co/banner.png",
      avifHref: "https://media.yozora.moe/b/1/b-1280.avif",
    })

    assert.deepEqual(link, {
      rel: "preload",
      as: "image",
      href: "https://media.yozora.moe/b/1/b-1280.avif",
      type: "image/avif",
      fetchpriority: "high",
    })
  })

  test("falls back to legacy srcset when AVIF is absent", () => {
    const link = imagePreloadLink({
      src: "https://s4.anilist.co/large.jpg",
      srcSet:
        "https://s4.anilist.co/large.jpg 230w, https://s4.anilist.co/xl.jpg 460w",
      sizes: "240px",
      fetchpriority: "auto",
    })

    assert.deepEqual(link, {
      rel: "preload",
      as: "image",
      href: "https://s4.anilist.co/large.jpg",
      imagesrcset:
        "https://s4.anilist.co/large.jpg 230w, https://s4.anilist.co/xl.jpg 460w",
      imagesizes: "240px",
      fetchpriority: "auto",
    })
  })
})
