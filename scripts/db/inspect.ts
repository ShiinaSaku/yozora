/**
 * Read-only Neon database inspection helper.
 *
 * Replaces throwaway `bun --env-file=.env -e` snippets with a safe summary of
 * application tables or a single user/profile lookup by handle.
 *
 * Usage:
 *   bun run db:inspect
 *   bun run db:inspect <handle>
 */
import { neon } from "@neondatabase/serverless"

async function inspect() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("Set DATABASE_URL (e.g. via .env) before running.")
  const sql = neon(url)
  const handleArg = process.argv[2]?.replace(/^@/, "").trim().toLowerCase()

  const counts = await sql`
    SELECT
      (SELECT count(*)::int FROM "user") AS users,
      (SELECT count(*)::int FROM "user_profiles") AS profiles,
      (SELECT count(*)::int FROM "account") AS accounts,
      (SELECT count(*)::int FROM "session" WHERE expires_at > now()) AS active_sessions,
      (SELECT count(*)::int FROM "anime_entries") AS anime_entries,
      (SELECT count(*)::int FROM "collections") AS collections,
      (SELECT count(*)::int FROM "media") AS media_rows
  `
  console.log("Database counts:", counts[0])

  if (!handleArg) {
    const recentProfiles = await sql`
      SELECT p.handle, p.display_name, p.is_public,
             (SELECT count(*)::int FROM "anime_entries" e WHERE e.user_id = p.user_id) AS entries,
             EXISTS (SELECT 1 FROM "user" u WHERE u.id = p.user_id) AS has_auth_user
      FROM "user_profiles" p
      ORDER BY p.updated_at DESC
      LIMIT 10
    `
    console.table(recentProfiles)
    return
  }

  const profileRows = await sql`
    SELECT p.user_id, p.handle, p.display_name, p.is_public,
           p.anilist_username, p.mal_username, p.created_at, p.updated_at
    FROM "user_profiles" p
    WHERE lower(p.handle) = ${handleArg}
    LIMIT 1
  `
  if (profileRows.length === 0) {
    console.log(`No user_profiles row found for handle @${handleArg}.`)
    return
  }
  const profile = profileRows[0] as { user_id: string }
  const providers = await sql`
    SELECT provider_id, created_at FROM "account" WHERE user_id = ${profile.user_id}
  `
  const entriesByStatus = await sql`
    SELECT status, count(*)::int AS count
    FROM "anime_entries"
    WHERE user_id = ${profile.user_id}
    GROUP BY status
    ORDER BY count DESC
  `
  console.log("Profile:", profileRows[0])
  console.log("Linked accounts:", providers)
  console.log("Library entries by status:", entriesByStatus)
}

inspect().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
