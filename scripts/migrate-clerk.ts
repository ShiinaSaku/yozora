/**
 * Migrate Clerk users and external OAuth links (and optional password digests
 * from a Clerk Dashboard CSV export `exported_users.csv`) into Better Auth's
 * `user` and `account` tables, keeping existing `user_*` foreign keys intact
 * for `user_profiles`, `anime_entries`, and `collections`.
 *
 * Usage:
 *   CLERK_SECRET_KEY=sk_live_... DATABASE_URL=... bun scripts/migrate-clerk.ts
 */
import { existsSync, readFileSync } from "node:fs"
import { eq } from "drizzle-orm"
import { auth, provisionUserProfile } from "@/lib/auth"
import { db } from "@/lib/db"
import { account, user as userTable } from "@/lib/db/auth-schema"

interface ClerkApiUser {
  id: string
  first_name: string | null
  last_name: string | null
  username: string | null
  image_url: string | null
  created_at: number
  updated_at: number
  primary_email_address_id: string | null
  email_addresses: Array<{
    id: string
    email_address: string
    verification?: { status?: string } | null
  }>
  external_accounts: Array<{
    id: string
    provider: string
    provider_user_id: string
    approved_scopes?: string
    created_at: number
    updated_at: number
  }>
}

function parseCsvPasswords(csvPath: string): Map<string, string> {
  const digests = new Map<string, string>()
  if (!existsSync(csvPath)) return digests

  const lines = readFileSync(csvPath, "utf8").split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return digests

  const headers = lines[0]!.split(",").map((col) => col.trim())
  const idIdx = headers.indexOf("id")
  const digestIdx = headers.indexOf("password_digest")
  if (idIdx === -1 || digestIdx === -1) return digests

  for (const row of lines.slice(1)) {
    const cols = row.split(",")
    const id = cols[idIdx]?.trim()
    const digest = cols[digestIdx]?.trim()
    if (id && digest) digests.set(id, digest)
  }
  return digests
}

async function fetchAllClerkUsers(secretKey: string): Promise<ClerkApiUser[]> {
  const users: ClerkApiUser[] = []
  for (let offset = 0; ; offset += 100) {
    const response = await fetch(
      `https://api.clerk.com/v1/users?limit=100&offset=${offset}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      }
    )
    if (!response.ok) {
      throw new Error(
        `Clerk API error (${response.status}): ${await response.text()}`
      )
    }
    const page = (await response.json()) as ClerkApiUser[]
    if (!Array.isArray(page) || page.length === 0) break
    users.push(...page)
    if (page.length < 100) break
  }
  return users
}

function mapProviderId(clerkProvider: string): string {
  const clean = clerkProvider.replace(/^oauth_/, "")
  return clean === "x" ? "twitter" : clean
}

async function run() {
  const secretKey = process.env.CLERK_SECRET_KEY
  if (!secretKey) {
    throw new Error("Set CLERK_SECRET_KEY to fetch users from Clerk.")
  }

  // Ensure auth config initializes cleanly.
  await auth.$context
  const passwordDigests = parseCsvPasswords("exported_users.csv")
  const clerkUsers = await fetchAllClerkUsers(secretKey)

  let migratedUsers = 0
  let linkedAccounts = 0

  for (const entry of clerkUsers) {
    const primaryEmail =
      entry.email_addresses.find(
        (e) => e.id === entry.primary_email_address_id
      ) ?? entry.email_addresses[0]
    if (!primaryEmail?.email_address) continue

    const name =
      [entry.first_name, entry.last_name].filter(Boolean).join(" ") ||
      entry.username ||
      primaryEmail.email_address.split("@")[0] ||
      "User"

    await db
      .insert(userTable)
      .values({
        id: entry.id,
        name,
        email: primaryEmail.email_address,
        emailVerified: primaryEmail.verification?.status === "verified",
        image: entry.image_url,
        createdAt: new Date(entry.created_at),
        updatedAt: new Date(entry.updated_at),
      })
      .onConflictDoNothing({ target: userTable.id })

    migratedUsers++

    await provisionUserProfile({
      id: entry.id,
      name,
      email: primaryEmail.email_address,
      image: entry.image_url,
    })

    const digest = passwordDigests.get(entry.id)
    if (digest) {
      const existingCred = await db
        .select({ id: account.id })
        .from(account)
        .where(eq(account.userId, entry.id))
        .limit(1)
      if (existingCred.length === 0) {
        await db.insert(account).values({
          id: `cred_${entry.id}`,
          accountId: entry.id,
          providerId: "credential",
          userId: entry.id,
          password: digest,
          createdAt: new Date(entry.created_at),
          updatedAt: new Date(entry.updated_at),
        })
        linkedAccounts++
      }
    }

    for (const ext of entry.external_accounts ?? []) {
      const providerId = mapProviderId(ext.provider)
      await db
        .insert(account)
        .values({
          id: ext.id,
          accountId: ext.provider_user_id,
          providerId,
          userId: entry.id,
          scope: ext.approved_scopes ?? null,
          createdAt: new Date(ext.created_at),
          updatedAt: new Date(ext.updated_at),
        })
        .onConflictDoNothing({ target: account.id })
      linkedAccounts++
    }
  }

  console.log(
    `Migrated ${migratedUsers} Clerk users and ${linkedAccounts} auth account links.`
  )
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
