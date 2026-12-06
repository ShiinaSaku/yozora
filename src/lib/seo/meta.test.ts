import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { canonicalLinks, imagePreloadLink, LICENSE_URL } from "./meta"
import { generateAnimeJsonLd, generateDatasetJsonLd } from "./json-ld"

describe("canonicalLinks", () => {
  test("includes canonical URL and MIT license link", () => {
    assert.deepEqual(canonicalLinks("/seasonal"), [
      { rel: "canonical", href: "https://yozora.moe/seasonal" },
      { rel: "license", href: LICENSE_URL },
    ])
  })
})

describe("generateDatasetJsonLd", () => {
  test("includes license field on Dataset structured data", () => {
    assert.equal(generateDatasetJsonLd().license, LICENSE_URL)
  })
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
