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
const mediaSql = readFileSync(
  "drizzle/20261204133314_media_r2_assets/migration.sql",
  "utf8"
)
const additions = [
  ...mediaSql.matchAll(
    /ALTER TABLE "media" ADD COLUMN "(\w+)" (text|timestamp);/g
  ),
]
const authSql = readFileSync(
  "drizzle/20261208135053_better_auth/migration.sql",
  "utf8"
)
const authColumns = [
  ...authSql.matchAll(/CREATE TABLE "(\w+)" \(([\s\S]*?)\);/g),
].flatMap(([, table, body]) =>
  [...body.matchAll(/^\s+"(\w+)" /gm)].map(([, column]) => `${table}.${column}`)
)
const passkeySql = readFileSync(
  "drizzle/20261209075915_passkey/migration.sql",
  "utf8"
)
const passkeyColumns = [
  ...passkeySql.matchAll(/CREATE TABLE "(\w+)" \(([\s\S]*?)\);/g),
].flatMap(([, table, body]) =>
  [...body.matchAll(/^\s+"(\w+)" /gm)].map(([, column]) => `${table}.${column}`)
)

test("the baseline lacks the asset and auth fields, and applying migrations satisfies preflight", () => {
  const mediaRequired = additions.map(([, name]) => `media.${name}`)
  assert.equal(mediaRequired.length, 5)
  assert.ok(authColumns.length > 0)
  assert.ok(passkeyColumns.length > 0)
  const required = [...mediaRequired, ...authColumns, ...passkeyColumns]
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
