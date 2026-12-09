import { strict as assert } from "node:assert"
import { describe, test } from "node:test"
import { renderMarkdown } from "@/lib/markdown"
import {
  createArtworkMarkdown,
  getCatalogArtwork,
  insertArtworkMarkdown,
} from "./markdown-artwork"

const cover = "https://media.yozora.moe/c/21/cover-800.webp"
const banner = "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21.jpg"

describe("catalog artwork", () => {
  test("selects display-ready cover and banner from existing catalog fields", () => {
    assert.deepEqual(
      getCatalogArtwork({
        cover: "https://s4.anilist.co/cover.jpg",
        coverLarge: cover,
        banner,
        bannerWebp: "https://media.yozora.moe/b/21/banner-1280.webp",
      }),
      { cover, banner: "https://media.yozora.moe/b/21/banner-1280.webp" }
    )
  })

  test("only offers available public artwork, not placeholders or credentialed addresses", () => {
    assert.deepEqual(
      getCatalogArtwork({
        cover: "https://placehold.co/600x850/171622/F8F7FC?text=Yozora",
        coverLarge: "https://user:secret@media.yozora.moe/cover.webp",
        coverExtraLarge: "https://media.yozora.moe/cover.webp?token=signed",
        banner,
      }),
      { cover: undefined, banner }
    )

    assert.deepEqual(
      getCatalogArtwork({
        cover: "https://media.yozora.moe.example.org/cover.webp",
        coverLarge: "data:image/png;base64,iVBOR",
        coverMedium: cover,
        banner: "https://media.yozora.moe/banner.svg",
      }),
      { cover, banner: undefined }
    )
  })

  test("renders ordinary Markdown with descriptive, escaped alt text in the public renderer", async () => {
    const markdown = createArtworkMarkdown(
      "Anime [Special] & <Extras>\nPart 2",
      "cover",
      "https://media.yozora.moe/c/cover(2).webp"
    )
    assert.equal(
      markdown,
      "![Cover artwork for Anime (Special) & <Extras> Part 2](https://media.yozora.moe/c/cover%282%29.webp)"
    )
    assert.ok(
      (await renderMarkdown(markdown)).includes(
        '<img src="https://media.yozora.moe/c/cover%282%29.webp" alt="Cover artwork for Anime (Special) &amp; &lt;Extras&gt; Part 2"'
      )
    )
    assert.ok(
      (
        await renderMarkdown(
          createArtworkMarkdown("One Piece", "banner", banner)
        )
      ).includes('alt="Banner artwork for One Piece"')
    )
  })

  test("replaces a selection on its own line and respects the bio limit", () => {
    const source = "Before selected after"
    const markdown = createArtworkMarkdown("One Piece", "cover", cover)
    const expected = `Before \n\n${markdown}\n\n after`
    assert.deepEqual(
      insertArtworkMarkdown(source, markdown, 7, 15, expected.length),
      {
        value: expected,
        cursor: 9 + markdown.length,
      }
    )
    assert.equal(
      insertArtworkMarkdown(source, markdown, 7, 15, expected.length - 1),
      null
    )
    assert.equal(
      insertArtworkMarkdown("Bio\n", markdown, 4, 4)?.value,
      `Bio\n\n${markdown}`
    )
    assert.equal(insertArtworkMarkdown("", markdown, 0, 0)?.value, markdown)
  })
})
