import { strict as assert } from "node:assert"
import { test } from "node:test"
import { catalogGuidePaths } from "./markdown-summary"

test("catalog guides have distinct static URLs, separate from the live pages", () => {
  const paths = catalogGuidePaths()
  assert.deepEqual(
    paths.map(({ params }) => `/guides/${params.guide}.md`),
    [
      "/guides/home.md",
      "/guides/airing.md",
      "/guides/seasonal.md",
      "/guides/radio.md",
    ]
  )
  for (const { props } of paths) {
    assert.match(props.markdown, /^# Yozora/)
    assert.match(props.markdown, /https:\/\/yozora\.moe\/llms\.txt/)
  }
})
