/**
 * Build wrapper that treats Astro/Vite/Svelte build warnings as failures.
 *
 * `astro build` exits 0 on non-fatal warnings like `[WARN] [astro-icon] ENOENT`,
 * `[vite-plugin-svelte]` a11y warnings, or Rollup `[INEFFECTIVE_DYNAMIC_IMPORT]`.
 * Failing here catches them before deployment or browser handoff.
 */
import { spawnSync } from "node:child_process"

const WARNING_PATTERNS = [
  /\[WARN\]\s+\[astro-icon\]/,
  /\[vite-plugin-svelte\]/,
  /\[INEFFECTIVE_DYNAMIC_IMPORT\]/,
  /Circular chunk:/,
]

const res = spawnSync("bun", ["run", "build"], {
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
})

if (res.stdout) process.stdout.write(res.stdout)
if (res.stderr) process.stderr.write(res.stderr)

if (res.status !== 0) {
  process.exit(res.status ?? 1)
}

const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`
const hits = combined
  .split(/\r?\n/)
  .filter((line) => WARNING_PATTERNS.some((re) => re.test(line)))

if (hits.length > 0) {
  console.error(
    `\nBuild emitted ${hits.length} disallowed warning(s):\n- ${hits.join("\n- ")}`
  )
  process.exit(1)
}

console.log("Build passed with zero disallowed warnings.")
