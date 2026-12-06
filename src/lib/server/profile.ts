import "zod/compile"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { z } from "zod"
import { db, isUniqueViolation } from "@/lib/db"
import { animeEntries, collections, userProfiles } from "@/lib/db/schema"
import type { NewUserProfile } from "@/lib/db/schema"
import { getAiringSchedule, getMultipleAnime } from "@/lib/catalog"
import type { CalendarAiringEvent } from "@/lib/calendar/ics"
import { getAnimeUrl } from "@/lib/utils/slug"
import { shelfEntryColumns, toShelfAnime } from "@/lib/server/shelf"
import {
  type ClerkBackendClient,
  describeClerkError,
  getClerkClient,
  isClerkNotFound,
} from "@/lib/server/clerk-api"
import { listPublicCollections } from "@/lib/server/collections"

// Plain async profile operations. Auth is enforced by callers: Astro pages
// pass a `requireUserId`-resolved id, Actions resolve it from
// `context.locals.auth()` before invoking these functions.

const handleSchema = z.compile(z.string().trim().min(1).max(50))

/**
 * Public profile page data: profile, aggregate stats, entries and anime.
 * Returns null when the handle is unknown or the profile is private
 * (page renders 404).
 *
 * Lookup is by `handle` only. Querying by Clerk `userId` as well used to make
 * `/u/<clerk_user_id>` serve the same content as `/u/<handle>` — a second,
 * internal-id-bearing URL for every profile, which then got indexed as
 * duplicate content. `/u/me` covers the "my own profile" case properly.
 */
export async function getPublicProfilePageData(rawHandle: string) {
  const parsed = handleSchema.safeParse(rawHandle)
  if (!parsed.success) return null

  const normalizedHandle = parsed.data.toLowerCase()
  const [profile] = (await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.handle, normalizedHandle))
    .limit(1)) as (typeof userProfiles.$inferSelect | undefined)[]

  if (!profile || !profile.isPublic) {
    return null
  }

  // Only collections the owner marked public; a private collection never leaves
  // the library page. Run all profile DB reads in parallel before resolving
  // catalog metadata.
  const [[stats], entries, publicCollections] = await Promise.all([
    db
      .select({
        totalEntries: sql<number>`count(*)`,
        totalEpisodes: sql<number>`coalesce(sum(${animeEntries.progress}), 0)`,
        meanScore: sql<number>`coalesce(avg(case when ${animeEntries.score} > 0 then ${animeEntries.score} end), 0)`,
        completedCount: sql<number>`count(case when ${animeEntries.status} = 'completed' then 1 end)`,
        watchingCount: sql<number>`count(case when ${animeEntries.status} in ('watching', 'rewatching') then 1 end)`,
      })
      .from(animeEntries)
      .where(
        and(
          eq(animeEntries.userId, profile.userId),
          eq(animeEntries.private, false)
        )
      ),
    db
      .select(shelfEntryColumns)
      .from(animeEntries)
      .where(
        and(
          eq(animeEntries.userId, profile.userId),
          eq(animeEntries.private, false)
        )
      )
      .orderBy(desc(animeEntries.updatedAt)),
    listPublicCollections(profile.userId),
  ])

  const anime =
    entries.length > 0
      ? (await getMultipleAnime(entries.map((entry) => entry.anilistId))).map(
          toShelfAnime
        )
      : []

  const totalEps = Number(stats.totalEpisodes || 0)
  const meanScoreNum = Number(stats.meanScore || 0)

  return {
    profile,
    collections: publicCollections,
    stats: {
      totalEntries: Number(stats.totalEntries || 0),
      totalEpisodes: totalEps,
      meanScore: meanScoreNum ? Number((meanScoreNum / 10).toFixed(1)) : null,
      daysWatched: Number(((totalEps * 24) / (60 * 24)).toFixed(1)),
      completedCount: Number(stats.completedCount || 0),
      watchingCount: Number(stats.watchingCount || 0),
    },
    entries,
    anime,
  }
}

/**
 * Upcoming broadcast events filtered to a public profile's active Watching /
 * Rewatching entries, powering `/u/[handle]/airing.ics`.
 */
export async function getPublicWatchingAiringEvents(
  rawHandle: string
): Promise<{
  handle: string
  displayName: string
  events: CalendarAiringEvent[]
} | null> {
  const parsed = handleSchema.safeParse(rawHandle)
  if (!parsed.success) return null

  const normalizedHandle = parsed.data.toLowerCase()
  const [profile] = (await db
    .select({
      userId: userProfiles.userId,
      handle: userProfiles.handle,
      displayName: userProfiles.displayName,
      isPublic: userProfiles.isPublic,
    })
    .from(userProfiles)
    .where(eq(userProfiles.handle, normalizedHandle))
    .limit(1)) as
    | {
        userId: string
        handle: string
        displayName: string
        isPublic: boolean
      }[]
    | []

  if (!profile || !profile.isPublic) return null

  const watchingRows = (await db
    .select({ anilistId: animeEntries.anilistId })
    .from(animeEntries)
    .where(
      and(
        eq(animeEntries.userId, profile.userId),
        eq(animeEntries.private, false),
        inArray(animeEntries.status, ["watching", "rewatching"])
      )
    )
    .limit(120)) as { anilistId: number }[]

  const watchingIds = new Set(watchingRows.map((row) => row.anilistId))
  if (watchingIds.size === 0) {
    return {
      handle: profile.handle,
      displayName: profile.displayName,
      events: [],
    }
  }

  const nowEpoch = Math.floor(Date.now() / 1000)
  const [schedule, watchingAnime] = await Promise.all([
    getAiringSchedule(120).catch(() => []),
    getMultipleAnime([...watchingIds]).catch(() => []),
  ])

  const eventsByKey = new Map<string, CalendarAiringEvent>()
  for (const item of schedule) {
    if (!watchingIds.has(item.media.id)) continue
    const key = `${item.media.id}:${item.episode}`
    eventsByKey.set(key, {
      uid: `watching-${profile.handle}-${item.media.id}-ep${item.episode}@yozora.moe`,
      episode: item.episode,
      airingAt: item.airingAt,
      title: item.media.title,
      url: getAnimeUrl(item.media),
      durationMinutes: item.media.duration,
    })
  }

  for (const anime of watchingAnime) {
    const next = anime.nextAiring
    if (!next || next.airingAt < nowEpoch) continue
    const key = `${anime.id}:${next.episode}`
    if (eventsByKey.has(key)) continue
    eventsByKey.set(key, {
      uid: `watching-${profile.handle}-${anime.id}-ep${next.episode}@yozora.moe`,
      episode: next.episode,
      airingAt: next.airingAt,
      title: anime.title,
      url: getAnimeUrl(anime),
      durationMinutes: anime.duration,
    })
  }

  const events = [...eventsByKey.values()].sort(
    (a, b) => a.airingAt - b.airingAt
  )

  return {
    handle: profile.handle,
    displayName: profile.displayName,
    events,
  }
}

const updateProfileSchema = z.compile(
  z.object({
    handle: z
      .string()
      .min(1)
      .max(30)
      .regex(
        /^[\w-]+$/,
        "Handle can only contain letters, numbers, dashes and underscores"
      )
      .optional(),
    displayName: z.string().min(1).max(50).optional(),
    avatarUrl: z.url().optional().nullable().or(z.literal("")),
    bannerUrl: z.url().optional().nullable().or(z.literal("")),
    bio: z.string().max(2000).optional().nullable(),
    isPublic: z.boolean().optional(),
    anilistUsername: z.string().max(50).optional().nullable(),
    malUsername: z.string().max(50).optional().nullable(),
    pinnedAnimeIds: z.array(z.number().int()).max(6).optional().nullable(),
    favoriteGenres: z.array(z.string()).max(10).optional().nullable(),
  })
)

/**
 * Fetch a user's private profile.
 */
export async function getMyProfile(userId: string) {
  const [profile] = (await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1)) as (typeof userProfiles.$inferSelect | undefined)[]

  return profile ?? null
}

/**
 * Update or initialize a user's profile.
 */
export async function updateProfile(
  userId: string,
  rawData: unknown
): Promise<typeof userProfiles.$inferSelect> {
  const data = updateProfileSchema.parse(rawData)

  let handle = data.handle?.trim().toLowerCase()
  if (!handle) {
    const [current] = (await db
      .select({ handle: userProfiles.handle })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1)) as ({ handle: string } | undefined)[]
    handle = current?.handle || userId.slice(-8)
  } else if (handle === "me") {
    throw new Error("Handle is reserved")
  } else {
    const [existingHandle] = (await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.handle, handle))
      .limit(1)) as (typeof userProfiles.$inferSelect | undefined)[]

    if (existingHandle && existingHandle.userId !== userId) {
      throw new Error("Handle already taken")
    }
  }

  // Only fields the caller actually sent are written.
  //
  // Treating an absent field as "reset to default" quietly destroyed data on any
  // partial update, and it did so in the worst possible way for `isPublic`:
  // `?? true` turned every partial save into a silent un-privatisation of a
  // private profile.
  const patch: Partial<NewUserProfile> = {}
  if (data.displayName !== undefined) patch.displayName = data.displayName
  if (data.avatarUrl !== undefined) patch.avatarUrl = data.avatarUrl || null
  if (data.bannerUrl !== undefined) patch.bannerUrl = data.bannerUrl || null
  if (data.bio !== undefined) patch.bio = data.bio || null
  if (data.isPublic !== undefined) patch.isPublic = data.isPublic
  if (data.anilistUsername !== undefined) {
    patch.anilistUsername = data.anilistUsername || null
  }
  if (data.malUsername !== undefined) {
    patch.malUsername = data.malUsername || null
  }
  if (data.pinnedAnimeIds !== undefined) {
    patch.pinnedAnimeIds = data.pinnedAnimeIds ?? []
  }
  if (data.favoriteGenres !== undefined) {
    patch.favoriteGenres = data.favoriteGenres ?? []
  }
  patch.updatedAt = new Date()

  try {
    const [updated] = await db
      .insert(userProfiles)
      .values({
        // Insert-only defaults: an account's first save creates the row.
        userId,
        handle,
        displayName: patch.displayName ?? "User",
        isPublic: patch.isPublic ?? true,
        avatarUrl: patch.avatarUrl,
        bannerUrl: patch.bannerUrl,
        bio: patch.bio,
        anilistUsername: patch.anilistUsername,
        malUsername: patch.malUsername,
        pinnedAnimeIds: patch.pinnedAnimeIds,
        favoriteGenres: patch.favoriteGenres,
        updatedAt: patch.updatedAt,
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: { handle, ...patch },
      })
      .returning()

    return updated
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new Error("Handle already taken", { cause: error })
    }
    throw error
  }
}

/**
 * Delete the Clerk identity behind a user id.
 *
 * The danger-zone action used to remove only Yozora rows, leaving the Clerk
 * account alive. Clerk reserves usernames instance-wide, so the handle stayed
 * "taken" forever: the owner could not register it again and nobody else could
 * take it either, while our database said it was free.
 *
 * Only real Clerk ids are sent (`user_…`): dev seeds and tests use synthetic
 * ids and must never reach the API. A 404 means the identity is already gone,
 * which is the state we want.
 */
async function deleteClerkUser(
  userId: string,
  client?: ClerkBackendClient
): Promise<void> {
  // Synthetic ids (dev seeds, tests) never reach the API.
  if (!userId.startsWith("user_")) return

  try {
    const clerk = client ?? getClerkClient()
    await clerk.users.deleteUser(userId)
  } catch (error) {
    // 404 means it is already gone, which is the state we want.
    if (isClerkNotFound(error)) return
    throw new Error(describeClerkError(error), { cause: error })
  }
}

/**
 * Permanently delete an account: the Clerk identity, library entries,
 * collections, episode progress and profile.
 *
 * Clerk goes first on purpose. If it refuses, nothing local has been destroyed
 * yet and the user can retry; the reverse order would leave a half-deleted
 * account whose username is still reserved.
 */
export async function deleteUserData(
  userId: string,
  client?: ClerkBackendClient
) {
  await deleteClerkUser(userId, client)

  const deletedEntries = await db
    .delete(animeEntries)
    .where(eq(animeEntries.userId, userId))
    .returning({ id: animeEntries.id })

  const deletedCollections = await db
    .delete(collections)
    .where(eq(collections.userId, userId))
    .returning({ id: collections.id })

  await db.delete(userProfiles).where(eq(userProfiles.userId, userId))

  return {
    deletedEntries: deletedEntries.length,
    deletedCollections: deletedCollections.length,
  }
}
