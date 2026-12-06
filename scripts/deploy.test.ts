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
const gates = ["db:check", "build", "db:preflight"]

for (const scenario of [...gates, "deploy", "skip", "success"]) {
  test(`release sequence: ${scenario}`, () => {
    const cwd = mkdtempSync(join(tmpdir(), "yozora-release-test-"))
    try {
      writeFileSync(
        join(cwd, ".env.production"),
        "DATABASE_URL=postgres://app@prod.invalid/db\n"
      )
      writeFileSync(
        join(cwd, "wrangler.jsonc"),
        JSON.stringify({
          vars: { PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_fixture" },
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
      const expected = gates.includes(scenario)
        ? gates.slice(0, gates.indexOf(scenario) + 1)
        : [...gates, "wrangler"]
      assert.deepEqual(
        readFileSync(join(cwd, "calls"), "utf8").trim().split("\n"),
        expected
      )
      assert.equal(existsSync(join(cwd, ".env")), false)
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
