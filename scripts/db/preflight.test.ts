import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { missingColumns } from "./preflight"

const baseline = JSON.parse(
  readFileSync("drizzle/20261203153409_baseline/snapshot.json", "utf8")
) as {
  ddl: { entityType: string; table?: string; name: string }[]
}
const before = new Set(
  baseline.ddl
    .filter((item) => item.entityType === "columns")
    .map((item) => `${item.table}.${item.name}`)
)
const sql = readFileSync(
  "drizzle/20261204133314_media_r2_assets/migration.sql",
  "utf8"
)
const additions = [
  ...sql.matchAll(/ALTER TABLE "media" ADD COLUMN "(\w+)" (text|timestamp);/g),
]

test("the baseline lacks the asset fields, and applying the migration satisfies preflight", () => {
  const required = additions.map(([, name]) => `media.${name}`)
  assert.equal(required.length, 5)
  assert.deepEqual(missingColumns(before).sort(), required.toSorted())
  assert.deepEqual(missingColumns(new Set([...before, ...required])), [])
})

test("standalone ingest setup upgrades every asset column on an existing catalog", () => {
  const setup = readFileSync("scripts/ingest/setup.ts", "utf8")
  assert.equal(additions.length, 5)
  for (const [, name, type] of additions) {
    assert.match(
      setup,
      new RegExp(`ADD COLUMN IF NOT EXISTS ${name} ${type}\\b`)
    )
  }
})
