import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"

/**
 * Neon over HTTP, lazily initialised.
 *
 * drizzle-orm 1.0 reworked the neon-http factory: the positional
 * `drizzle(client, { schema })` form is gone, and `DrizzlePgConfig` for this
 * driver omits `schema` entirely — it now only carries `relations`. Passing a
 * schema was never needed here: the relational `db.query.*` API is not used
 * anywhere in the app, every query is built from the table objects themselves.
 */
function createDb() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required for database-backed Yozora features"
    )
  }
  return drizzle({ client: neon(connectionString) })
}

let _db: ReturnType<typeof createDb> | null = null

function getDb() {
  if (!_db) {
    _db = createDb()
  }
  return _db
}

export const db = new Proxy({} as ReturnType<typeof createDb>, {
  get(_target, prop) {
    const instance = getDb()
    return Reflect.get(instance, prop)
  },
})

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  )
}
