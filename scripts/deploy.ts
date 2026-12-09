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
  "PUBLIC_GOOGLE_SITE_VERIFICATION",
  "PUBLIC_BING_SITE_VERIFICATION",
  "PUBLIC_YANDEX_SITE_VERIFICATION",
  "PUBLIC_MEDIA_CDN_URL",
] as const

const SECRET_KEYS = [
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "DATABASE_URL",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "TWITTER_CLIENT_ID",
  "TWITTER_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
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
    case "BETTER_AUTH_SECRET":
      return value.length >= 32
        ? null
        : "must be at least 32 characters (openssl rand -base64 32)"
    case "BETTER_AUTH_URL":
    case "PUBLIC_APP_URL": {
      try {
        return new URL(value).protocol === "https:"
          ? null
          : "must be an https URL"
      } catch {
        return "is not a valid URL"
      }
    }
    case "ANIMETHEMES_GRAPHQL_URL":
    case "MEDIA_CDN_URL":
    case "PUBLIC_MEDIA_CDN_URL":
      return value.startsWith("https://") ? null : "must be an https URL"
    case "RESEND_API_KEY":
      return /^re_[a-zA-Z0-9_-]+$/.test(value)
        ? null
        : "must be a Resend API key"
    case "EMAIL_FROM": {
      const mailbox = value.includes("<")
        ? value.match(/^[^<>]+<([^<>]+)>$/)?.[1]
        : value
      return mailbox &&
        !/[\r\n]/.test(value) &&
        /^[^\s<>@,]+@[^\s<>@,]+\.[^\s<>@,]+$/.test(mailbox)
        ? null
        : "must be a sender like Yozora <no-reply@yozora.moe>"
    }
    case "EMAIL_REPLY_TO":
      return /^[^\s<>@,]+@[^\s<>@,]+\.[^\s<>@,]+$/.test(value)
        ? null
        : "must be an email address"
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

if (!skipSecrets && !isReal(prod.BETTER_AUTH_SECRET)) {
  console.error(
    `Missing Better Auth signing secret: set BETTER_AUTH_SECRET (>= 32 chars) in ${prodPath} (or pass --skip-secrets).`
  )
  process.exit(1)
}

// Validate every value before uploading anything: a bad secret should stop the
// deploy, not land on the Worker.
const invalid = [...BUILD_KEYS, ...SECRET_KEYS]
  .filter((key) => isReal(prod[key]))
  .map((key) => [key, validationError(key, prod[key] as string)] as const)
  .filter(([, error]) => error !== null)

if (!skipSecrets && isReal(prod.RESEND_API_KEY) !== isReal(prod.EMAIL_FROM)) {
  console.error(
    "Set both RESEND_API_KEY and EMAIL_FROM to enable authentication email, or leave both unset."
  )
  process.exit(1)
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
  const value = prod[key] ?? wrangler.vars?.[key]
  if (isReal(value)) buildEnv[key] = value
}

execFileSync("bun", ["run", "verify"], { stdio: "inherit" })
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
