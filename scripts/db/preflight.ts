import { neon } from "@neondatabase/serverless"
import { getColumns, getTableName, isTable } from "drizzle-orm"
import * as schema from "../../src/lib/db/schema"

export function missingColumns(present: ReadonlySet<string>): string[] {
  return Object.values(schema).flatMap((table) => {
    if (!isTable(table)) return []
    return Object.values(getColumns(table))
      .map((column) => `${getTableName(table)}.${column.name}`)
      .filter((key) => !present.has(key))
  })
}

async function preflight() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("Set DATABASE_URL for the target Neon database.")
  const rows = await (async () => {
    try {
      const sql = neon(url)
      return await sql`
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
      `
    } catch {
      // Never echo a connection string or env values in release logs.
      throw new Error(
        "Could not inspect the target database. Check DATABASE_URL and connectivity."
      )
    }
  })()
  const missing = missingColumns(
    new Set(rows.map((r) => `${r.table_name}.${r.column_name}`))
  )
  if (missing.length)
    throw new Error(`Missing or inaccessible columns: ${missing.join(", ")}`)
  console.log("All application columns are visible in public.")
}

if (import.meta.main) {
  preflight().catch((error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
