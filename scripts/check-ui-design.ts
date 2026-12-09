/**
 * Checks `.svelte` and `.astro` UI components for DESIGN.md layout constraints:
 * - `<span>` elements using `.truncate` without `min-w-0` / `max-w-*` / `block` / `flex-1` / `w-full`
 * - full-width flex `<button>` containers with `.truncate` descendants lacking `overflow-hidden`
 *
 * Usage: `bun scripts/check-ui-design.ts [--strict]`
 */
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

function collectUiFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectUiFiles(full))
    } else if (entry.isFile() && /\.(svelte|astro)$/.test(entry.name)) {
      results.push(full)
    }
  }
  return results
}

function lineOf(source: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) {
    if (source.charCodeAt(i) === 10) line++
  }
  return line
}

const strict = process.argv.includes("--strict")
const roots = ["src/components", "src/pages", "src/layouts"].map((dir) =>
  join(process.cwd(), dir)
)
const files = roots.flatMap((dir) => collectUiFiles(dir))

const spanWarnings: string[] = []
const buttonWarnings: string[] = []

for (const file of files) {
  const source = readFileSync(file, "utf8")
  const relFile = relative(process.cwd(), file)

  for (const match of source.matchAll(/<span\b[^>]*>/g)) {
    const tag = match[0]
    if (
      /\btruncate\b/.test(tag) &&
      !/\b(min-w-0|max-w-|w-full|flex-1|block)\b/.test(tag)
    ) {
      const line = lineOf(source, match.index ?? 0)
      spanWarnings.push(
        `${relFile}:${line}: ${tag.replace(/\s+/g, " ").trim()}`
      )
    }
  }

  for (const match of source.matchAll(/<button\b[^>]*>/g)) {
    const tag = match[0]
    const start = match.index ?? 0
    if (/\bflex\b/.test(tag) && /\bw-full\b/.test(tag)) {
      const lookahead = source.slice(start, start + 1200)
      if (lookahead.includes("truncate") && !/\boverflow-hidden\b/.test(tag)) {
        const line = lineOf(source, start)
        buttonWarnings.push(
          `${relFile}:${line}: ${tag.replace(/\s+/g, " ").trim()}`
        )
      }
    }
  }
}

const total = spanWarnings.length + buttonWarnings.length
console.log(
  `UI design check scanned ${files.length} files: ${spanWarnings.length} unbounded .truncate spans, ${buttonWarnings.length} overflow-risk flex buttons.`
)
for (const item of [...spanWarnings, ...buttonWarnings]) {
  console.warn(`  [warn] ${item}`)
}

if (strict && total > 0) {
  process.exit(1)
}
