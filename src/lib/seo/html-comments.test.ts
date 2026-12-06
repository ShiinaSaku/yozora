import { strict as assert } from "node:assert"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, test } from "node:test"

const SRC_ROOT = join(process.cwd(), "src")
const LICENSE_BANNER =
  "<!-- Yozora — Copyright (c) 2026 Hikari Contributors — MIT License (https://yozora.moe) -->"

function collectAstroFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectAstroFiles(full))
    } else if (entry.isFile() && entry.name.endsWith(".astro")) {
      results.push(full)
    }
  }
  return results
}

describe("rendered Astro HTML comments", () => {
  test("only the Yozora license branding comment appears in Astro templates", () => {
    const offenders: string[] = []

    for (const file of collectAstroFiles(SRC_ROOT)) {
      const source = readFileSync(file, "utf8")
      const matches = source.match(/<!--[\s\S]*?-->/g) ?? []
      for (const comment of matches) {
        if (comment !== LICENSE_BANNER) {
          offenders.push(`${relative(SRC_ROOT, file)}: ${comment}`)
        }
      }
    }

    assert.deepEqual(offenders, [])
  })
})
