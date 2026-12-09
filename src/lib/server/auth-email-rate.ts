import { and, lt, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { rateLimit } from "@/lib/db/auth-schema"
import { emailAuthDigest } from "./auth-email-policy"

async function consume(key: string, max: number, intervalMs: number) {
  const now = Date.now()
  const boundary = now - intervalMs
  const expired = lt(rateLimit.lastRequest, boundary)
  const rows = await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
      },
      setWhere: and(or(expired, lt(rateLimit.count, max))),
    })
    .returning({ id: rateLimit.id })
  return rows.length > 0
}

/** In addition to Better Auth's DB-backed per-IP request caps. No inbox in a key. */
export async function reserveAuthEmail(
  secret: string,
  flow: string,
  email: string
) {
  const key = emailAuthDigest(secret, `recipient:${flow}`, email.toLowerCase())
  if (!(await consume(`yozora-email:${key}`, 1, 60_000))) return false
  return consume("yozora-email:global", 20, 60_000)
}
