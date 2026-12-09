import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const script = fileURLToPath(new URL("./deploy.ts", import.meta.url))
const gates = ["verify", "build", "db:preflight"]

for (const scenario of [
  ...gates,
  "deploy",
  "skip",
  "success",
  "partial-email",
]) {
  test(`release sequence: ${scenario}`, () => {
    const cwd = mkdtempSync(join(tmpdir(), "yozora-release-test-"))
    try {
      writeFileSync(
        join(cwd, ".env.production"),
        [
          "DATABASE_URL=postgres://app@prod.invalid/db",
          "BETTER_AUTH_SECRET=test-secret-with-at-least-thirty-two-bytes-length",
          "RESEND_API_KEY=re_isolated_test1",
          ...(scenario === "partial-email"
            ? []
            : [
                'EMAIL_FROM="Yozora <no-reply@example.test>"',
                "EMAIL_REPLY_TO=hello@example.test",
                "EMAIL_NOT_ALLOWED=debug",
              ]),
        ].join("\n")
      )
      writeFileSync(
        join(cwd, "wrangler.jsonc"),
        JSON.stringify({
          vars: { PUBLIC_MEDIA_CDN_URL: "https://media.yozora.moe" },
        })
      )
      // Stub every child command; no build, database, Wrangler, or network access.
      writeFileSync(
        join(cwd, "bun"),
        `#!/bin/sh
set -eu
echo "$2" >> calls
if [ "$2" = db:preflight ]; then test "$DATABASE_URL" = 'postgres://app@prod.invalid/db'; fi
if [ "$2" = wrangler ]; then
  test "$3" = deploy
  if [ "$SCENARIO" = skip ]; then test "$#" = 3; else
    test "$4" = --secrets-file && test -s "$5"
    echo "$5" > secret-path
    /bin/cp "$5" captured-secrets.json
  fi
  test "$SCENARIO" != deploy
else
  test "$SCENARIO" != "$2"
fi
`,
        { mode: 0o700 }
      )
      const result = spawnSync(
        process.execPath,
        [script, ...(scenario === "skip" ? ["--skip-secrets"] : [])],
        {
          cwd,
          env: {
            PATH: cwd,
            SCENARIO: scenario,
            DATABASE_URL: "postgres://developer@local.invalid/db",
          },
        }
      )
      assert.equal(
        result.status === 0,
        scenario === "skip" || scenario === "success",
        result.stderr.toString()
      )
      if (scenario === "partial-email") {
        assert.match(
          result.stderr.toString(),
          /both RESEND_API_KEY and EMAIL_FROM/
        )
        assert.equal(existsSync(join(cwd, "calls")), false)
        return
      }
      const expected = gates.includes(scenario)
        ? gates.slice(0, gates.indexOf(scenario) + 1)
        : [...gates, "wrangler"]
      assert.deepEqual(
        readFileSync(join(cwd, "calls"), "utf8").trim().split("\n"),
        expected
      )
      assert.equal(existsSync(join(cwd, ".env")), false)
      if (scenario === "success") {
        const captured = JSON.parse(
          readFileSync(join(cwd, "captured-secrets.json"), "utf8")
        )
        assert.equal(captured.RESEND_API_KEY, "re_isolated_test1")
        assert.equal(captured.EMAIL_FROM, "Yozora <no-reply@example.test>")
        assert.equal(captured.EMAIL_REPLY_TO, "hello@example.test")
        assert.equal(captured.EMAIL_NOT_ALLOWED, undefined)
      }
      if (existsSync(join(cwd, "secret-path"))) {
        assert.equal(
          existsSync(readFileSync(join(cwd, "secret-path"), "utf8").trim()),
          false
        )
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })
}
