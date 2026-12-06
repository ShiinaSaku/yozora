/**
 * Production deploy.
 *
 * Build and check the explicit production database before contacting Cloudflare.
 * Optional secrets are deployed with the same Worker version, not individually.
 * Usage: `bun run deploy` (add `--skip-secrets` to preserve deployed secrets).
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const BUILD_KEYS = [
  "PUBLIC_APP_URL",
  "PUBLIC_CLERK_PUBLISHABLE_KEY",
  "PUBLIC_GOOGLE_SITE_VERIFICATION",
  "PUBLIC_BING_SITE_VERIFICATION",
  "PUBLIC_YANDEX_SITE_VERIFICATION",
  "PUBLIC_ANILIST_API_URL",
  "PUBLIC_MEDIA_CDN_URL",
] as const

const SECRET_KEYS = [
  "CLERK_SECRET_KEY",
  "DATABASE_URL",
  "CLERK_WEBHOOK_SIGNING_SECRET",
  "ANILIST_API_URL",
  "ANIMETHEMES_GRAPHQL_URL",
  "MEDIA_CDN_URL",
] as const

/** Placeholders like `pk_live_…` or `sk_live_xxx` must never be uploaded. */
function isReal(value: string | undefined): value is string {
  if (!value) return false
  if (value.trim().length === 0) return false
  return !/(…|\.\.\.|xxx|your_|change_me|placeholder)/i.test(value)
}

/**
 * Reject template values per key. The generic placeholder check above cannot
 * catch `postgresql://user:password@host/db`, which parses as a valid URL but
 * points at nothing — uploading it would silently break the Worker's database.
 */
function validationError(name: string, value: string): string | null {
  switch (name) {
    case "DATABASE_URL": {
      try {
        const url = new URL(value)
        if (!/^postgres(ql)?:$/.test(url.protocol)) {
          return "must be a postgres:// or postgresql:// URL"
        }
        if (!url.hostname.includes(".") || url.hostname === "host") {
          return "hostname looks like the template placeholder (…@host/db)"
        }
        return null
      } catch {
        return "is not a valid URL"
      }
    }
    case "CLERK_SECRET_KEY":
      return value.startsWith("sk_live_") ? null : "must start with sk_live_"
    case "CLERK_WEBHOOK_SIGNING_SECRET":
      return value.startsWith("whsec_") ? null : "must start with whsec_"
    case "PUBLIC_CLERK_PUBLISHABLE_KEY":
      return value.startsWith("pk_live_") ? null : "must start with pk_live_"
    case "PUBLIC_APP_URL": {
      try {
        return new URL(value).protocol === "https:"
          ? null
          : "must be an https URL"
      } catch {
        return "is not a valid URL"
      }
    }
    case "ANILIST_API_URL":
    case "ANIMETHEMES_GRAPHQL_URL":
    case "MEDIA_CDN_URL":
    case "PUBLIC_MEDIA_CDN_URL":
      return value.startsWith("https://") ? null : "must be an https URL"
    default:
      return null
  }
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
// Never preflight a DATABASE_URL implicitly loaded from a developer's .env.
const prod = parseEnvFile(prodPath)
if (!isReal(prod.DATABASE_URL)) {
  throw new Error(
    `Set the production DATABASE_URL in ${prodPath} before deploying`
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

// Validate every value before uploading anything: a bad secret should stop the
// deploy, not land on the Worker.
const invalid = [...BUILD_KEYS, ...SECRET_KEYS]
  .filter((key) => isReal(prod[key]))
  .map((key) => [key, validationError(key, prod[key] as string)] as const)
  .filter(([, error]) => error !== null)

if (validationError("PUBLIC_CLERK_PUBLISHABLE_KEY", liveKey)) {
  invalid.push([
    "PUBLIC_CLERK_PUBLISHABLE_KEY",
    validationError("PUBLIC_CLERK_PUBLISHABLE_KEY", liveKey),
  ])
}

if (invalid.length > 0) {
  console.error(
    "Refusing to deploy — invalid production values in .env.production:"
  )
  for (const [key, error] of invalid) console.error(`  ${key} ${error}`)
  process.exit(1)
}

// Process variables take precedence over Vite's dotenv files. Never rewrite .env.
const buildEnv = { ...process.env }
for (const key of BUILD_KEYS) {
  const value =
    key === "PUBLIC_CLERK_PUBLISHABLE_KEY"
      ? liveKey
      : (prod[key] ?? wrangler.vars?.[key])
  if (isReal(value)) buildEnv[key] = value
}

execFileSync("bun", ["run", "db:check"], { stdio: "inherit" })
execFileSync("bun", ["run", "build"], { env: buildEnv, stdio: "inherit" })
execFileSync("bun", ["run", "db:preflight"], {
  env: { ...process.env, DATABASE_URL: prod.DATABASE_URL },
  stdio: "inherit",
})

const secrets = Object.fromEntries(
  SECRET_KEYS.filter((key) => !skipSecrets && isReal(prod[key])).map((key) => [
    key,
    prod[key],
  ])
)
let tempDir: string | undefined
try {
  const args = ["run", "wrangler", "deploy"]
  if (Object.keys(secrets).length) {
    tempDir = mkdtempSync(join(tmpdir(), "yozora-deploy-"))
    const path = join(tempDir, "secrets.json")
    writeFileSync(path, JSON.stringify(secrets), { mode: 0o600, flag: "wx" })
    args.push("--secrets-file", path)
  }
  execFileSync("bun", args, { stdio: "inherit" })
} finally {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true })
}
