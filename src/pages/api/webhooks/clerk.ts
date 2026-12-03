import type { APIRoute } from "astro"
import { verifyWebhook, type WebhookEvent } from "@clerk/astro/webhooks"
import { eq } from "drizzle-orm"
import { db, isUniqueViolation } from "@/lib/db"
import { animeEntries, collections, userProfiles } from "@/lib/db/schema"

export const prerender = false

export const POST: APIRoute = async ({ request }) => {
  const signingSecret =
    process.env.CLERK_WEBHOOK_SIGNING_SECRET ||
    import.meta.env.CLERK_WEBHOOK_SIGNING_SECRET

  if (!signingSecret) {
    return Response.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    )
  }

  let evt: WebhookEvent
  try {
    evt = await verifyWebhook(request, { signingSecret })
  } catch {
    return Response.json(
      { error: "Invalid webhook signature" },
      { status: 400 }
    )
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const { id, username, first_name, last_name, image_url } = evt.data
    const displayName =
      [first_name, last_name].filter(Boolean).join(" ") || username || "User"

    try {
      if (evt.type === "user.created") {
        const fallbackHandle = (
          username || `user_${id.slice(-8)}`
        ).toLowerCase()
        await db
          .insert(userProfiles)
          .values({
            userId: id,
            handle: fallbackHandle,
            displayName,
            avatarUrl: image_url,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userProfiles.userId,
            set: {
              displayName,
              avatarUrl: image_url,
              updatedAt: new Date(),
            },
          })
      } else {
        await db
          .update(userProfiles)
          .set({ displayName, avatarUrl: image_url, updatedAt: new Date() })
          .where(eq(userProfiles.userId, id))
      }
    } catch (error) {
      if (isUniqueViolation(error)) {
        const fallbackHandle = `user_${id.slice(-8)}`
        await db
          .insert(userProfiles)
          .values({
            userId: id,
            handle: fallbackHandle,
            displayName,
            avatarUrl: image_url,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userProfiles.userId,
            set: { displayName, avatarUrl: image_url, updatedAt: new Date() },
          })
      } else {
        throw error
      }
    }
  } else if (evt.type === "user.deleted") {
    const { id } = evt.data
    if (id) {
      await db.delete(animeEntries).where(eq(animeEntries.userId, id))
      await db.delete(collections).where(eq(collections.userId, id))
      await db.delete(userProfiles).where(eq(userProfiles.userId, id))
    }
  }

  return Response.json({ success: true })
}
