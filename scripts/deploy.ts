/**
 * Production deploy.
 *
 * The build bakes PUBLIC_CLERK_PUBLISHABLE_KEY into the bundle, and Astro reads
 * it from `.env` (which holds the development instance key for local work).
 * Deploying without patching it would ship a test-instance build, so this
 * script swaps in the live key from `wrangler.jsonc`, builds, deploys, and
 * always restores the developer's `.env`.
 */
import { execSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const wrangler = JSON.parse(readFileSync("wrangler.jsonc", "utf8")) as {
  vars?: Record<string, string>
}

const liveKey = wrangler.vars?.PUBLIC_CLERK_PUBLISHABLE_KEY
if (!liveKey || !liveKey.startsWith("pk_live_")) {
  console.error(
    "wrangler.jsonc must define vars.PUBLIC_CLERK_PUBLISHABLE_KEY (pk_live_…)"
  )
  process.exit(1)
}

const envPath = ".env"
const original = readFileSync(envPath, "utf8")
const patched = /^PUBLIC_CLERK_PUBLISHABLE_KEY=.*$/m.test(original)
  ? original.replace(
      /^PUBLIC_CLERK_PUBLISHABLE_KEY=.*$/m,
      `PUBLIC_CLERK_PUBLISHABLE_KEY="${liveKey}"`
    )
  : `${original}\nPUBLIC_CLERK_PUBLISHABLE_KEY="${liveKey}"\n`

try {
  writeFileSync(envPath, patched)
  console.log("→ building with the production Clerk key")
  execSync("bunx astro build", { stdio: "inherit" })
  execSync("bunx tsc --noEmit", { stdio: "inherit" })
  console.log("→ deploying")
  execSync("bunx wrangler deploy", { stdio: "inherit" })
  console.log(
    "→ done. Restored .env; run `bun run indexnow` to re-submit URLs."
  )
} finally {
  writeFileSync(envPath, original)
}
