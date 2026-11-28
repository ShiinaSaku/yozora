/**
 * Production deploy.
 *
 * Reads `.env.production` (gitignored) when present:
 *  - PUBLIC_* values are merged into `.env` for the build (Astro bakes them in)
 *  - secret values are pushed to the Worker with `wrangler secret put`
 *  - the developer's `.env` is always restored afterwards
 *
 * Falls back to `wrangler.jsonc` for the Clerk publishable key so a deploy never
 * ships the development instance by accident.
 *
 * Usage: `bun run deploy` (add `--skip-secrets` to only build + deploy).
 */
import { execSync, spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"

const BUILD_KEYS = [
  "PUBLIC_APP_URL",
  "PUBLIC_CLERK_PUBLISHABLE_KEY",
  "PUBLIC_GOOGLE_SITE_VERIFICATION",
  "PUBLIC_BING_SITE_VERIFICATION",
  "PUBLIC_YANDEX_SITE_VERIFICATION",
  "PUBLIC_ANILIST_API_URL",
] as const

const SECRET_KEYS = [
  "CLERK_SECRET_KEY",
  "DATABASE_URL",
  "CLERK_WEBHOOK_SIGNING_SECRET",
  "ANILIST_API_URL",
  "ANIMETHEMES_GRAPHQL_URL",
] as const

/** Placeholders like `pk_live_…` or `sk_live_xxx` must never be uploaded. */
function isReal(value: string | undefined): value is string {
  if (!value) return false
  if (value.trim().length === 0) return false
  return !/(…|\.\.\.|xxx|your_|change_me|placeholder)/i.test(value)
}

function parseEnvFile(path: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue

    const eq = line.indexOf("=")
    if (eq === -1) continue

    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    values[key] = value
  }
  return values
}

const skipSecrets = process.argv.includes("--skip-secrets")
const prodPath = ".env.production"
const prod = existsSync(prodPath) ? parseEnvFile(prodPath) : {}

if (Object.keys(prod).length === 0) {
  console.warn(
    `! ${prodPath} not found — building from .env (development values)`
  )
}

const wrangler = JSON.parse(readFileSync("wrangler.jsonc", "utf8")) as {
  vars?: Record<string, string>
}
const liveKey = isReal(prod.PUBLIC_CLERK_PUBLISHABLE_KEY)
  ? prod.PUBLIC_CLERK_PUBLISHABLE_KEY
  : wrangler.vars?.PUBLIC_CLERK_PUBLISHABLE_KEY

if (!liveKey || !liveKey.startsWith("pk_live_")) {
  console.error(
    "Missing a production publishable key: set PUBLIC_CLERK_PUBLISHABLE_KEY in .env.production or wrangler.jsonc vars."
  )
  process.exit(1)
}

const envPath = ".env"
const originalEnv = readFileSync(envPath, "utf8")

// Merge build-time values over the developer's .env.
let deployEnv = originalEnv
const appliedBuildKeys: string[] = []
for (const key of BUILD_KEYS) {
  const value = key === "PUBLIC_CLERK_PUBLISHABLE_KEY" ? liveKey : prod[key]
  if (!isReal(value)) continue

  const line = `${key}="${value}"`
  deployEnv = new RegExp(`^${key}=.*$`, "m").test(deployEnv)
    ? deployEnv.replace(new RegExp(`^${key}=.*$`, "m"), line)
    : `${deployEnv}\n${line}\n`
  appliedBuildKeys.push(key)
}

const syncedSecrets: string[] = []

function syncSecret(name: string, value: string) {
  console.log(`→ uploading secret ${name}`)
  const result = spawnSync("bunx", ["wrangler", "secret", "put", name], {
    input: value,
    stdio: ["pipe", "inherit", "inherit"],
    env: process.env,
  })
  if (result.status !== 0) {
    throw new Error(`wrangler secret put ${name} failed`)
  }
  syncedSecrets.push(name)
}

try {
  if (!skipSecrets) {
    for (const key of SECRET_KEYS) {
      const value = prod[key]
      if (!isReal(value)) continue
      syncSecret(key, value)
    }
  }

  writeFileSync(envPath, deployEnv)
  console.log(
    `→ building (public keys: ${appliedBuildKeys.join(", ") || "none"})`
  )
  execSync("bunx astro build", { stdio: "inherit" })
  execSync("bunx tsc --noEmit", { stdio: "inherit" })

  console.log("→ deploying")
  execSync("bunx wrangler deploy", { stdio: "inherit" })

  console.log(
    `→ done. ${syncedSecrets.length ? `Synced secrets: ${syncedSecrets.join(", ")}. ` : ""}Restored .env. Run \`bun run indexnow\` to re-submit URLs.`
  )
} finally {
  writeFileSync(envPath, originalEnv)
}
