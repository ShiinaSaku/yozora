import "zod/compile"
import { and, desc, eq, sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import {
  animeEntries,
  collectionEntries,
  collections,
  type Collection,
} from "@/lib/db/schema"

/**
 * User-curated collections.
 *
 * The tables existed since the initial schema but nothing wrote to them, while
 * the library page advertised "custom collections". These operations close that
 * gap.
 *
 * Ownership is enforced here rather than in the callers: every mutation takes
 * the acting `userId` and scopes its WHERE clause by it, so a forged collection
 * id cannot touch another user's data. Auth (who the user is) is still the
 * caller's job.
 */

const nameSchema = z.string().trim().min(1).max(60)
const descriptionSchema = z.string().trim().max(500).optional().nullable()
const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Cover colour must be a hex value")
  .optional()
  .nullable()

const createCollectionSchema = z.compile(
  z.object({
    name: nameSchema,
    description: descriptionSchema,
    coverColor: colorSchema,
    private: z.boolean().default(false),
  })
)

const updateCollectionSchema = z.compile(
  z.object({
    collectionId: z.uuid(),
    name: nameSchema.optional(),
    description: descriptionSchema,
    coverColor: colorSchema,
    private: z.boolean().optional(),
  })
)

const collectionIdSchema = z.compile(z.uuid())

const entryRefSchema = z.compile(
  z.object({
    collectionId: z.uuid(),
    anilistId: z.number().int().positive(),
  })
)

/** A collection plus the AniList ids it holds, for rendering shelves. */
export interface CollectionWithEntries extends Collection {
  anilistIds: number[]
}

/**
 * Collections belonging to a user, newest activity first, each with the AniList
 * ids it contains.
 */
export async function listMyCollections(
  userId: string
): Promise<CollectionWithEntries[]> {
  const owned = await db
    .select()
    .from(collections)
    .where(eq(collections.userId, userId))
    .orderBy(desc(collections.updatedAt))

  if (owned.length === 0) return []

  // One join for every membership the user has, grouped in memory. Cheaper than
  // a correlated subquery per collection.
  const memberships = await db
    .select({
      collectionId: collectionEntries.collectionId,
      anilistId: animeEntries.anilistId,
    })
    .from(collectionEntries)
    .innerJoin(animeEntries, eq(animeEntries.id, collectionEntries.entryId))
    .where(eq(animeEntries.userId, userId))

  const byCollection = new Map<string, number[]>()
  for (const row of memberships) {
    const list = byCollection.get(row.collectionId)
    if (list) list.push(row.anilistId)
    else byCollection.set(row.collectionId, [row.anilistId])
  }

  return owned.map((collection) => ({
    ...collection,
    anilistIds: byCollection.get(collection.id) ?? [],
  }))
}

/**
 * Non-private collections for a public profile. Visibility is decided by the
 * collection's own `private` flag, so a private profile is handled by the
 * caller refusing to render at all.
 */
export async function listPublicCollections(
  userId: string
): Promise<CollectionWithEntries[]> {
  const all = await listMyCollections(userId)
  return all.filter((collection) => !collection.private)
}

/** Assert a collection exists and belongs to the user. */
async function requireOwnedCollection(
  userId: string,
  rawCollectionId: string
): Promise<Collection> {
  const collectionId = collectionIdSchema.parse(rawCollectionId)
  const [collection] = (await db
    .select()
    .from(collections)
    .where(
      and(eq(collections.id, collectionId), eq(collections.userId, userId))
    )
    .limit(1)) as (Collection | undefined)[]

  if (!collection) throw new Error("Collection not found")
  return collection
}

/** Reject duplicate names within one account (case-insensitive). */
async function assertNameAvailable(
  userId: string,
  name: string,
  exceptId?: string
): Promise<void> {
  const [existing] = (await db
    .select({ id: collections.id })
    .from(collections)
    .where(
      and(
        eq(collections.userId, userId),
        sql`lower(${collections.name}) = lower(${name})`
      )
    )
    .limit(1)) as ({ id: string } | undefined)[]

  if (existing && existing.id !== exceptId) {
    throw new Error("You already have a collection with that name")
  }
}

export async function createCollection(
  userId: string,
  rawInput: unknown
): Promise<Collection> {
  const input = createCollectionSchema.parse(rawInput)
  await assertNameAvailable(userId, input.name)

  const [created] = await db
    .insert(collections)
    .values({
      userId,
      name: input.name,
      description: input.description || null,
      coverColor: input.coverColor || null,
      private: input.private,
      updatedAt: new Date(),
    })
    .returning()

  return created
}

export async function updateCollection(
  userId: string,
  rawInput: unknown
): Promise<Collection> {
  const input = updateCollectionSchema.parse(rawInput)
  await requireOwnedCollection(userId, input.collectionId)

  // Partial update: only write the fields the caller sent, so renaming a
  // collection cannot silently wipe its description.
  const patch: Partial<Collection> = { updatedAt: new Date() }
  if (input.name !== undefined) {
    await assertNameAvailable(userId, input.name, input.collectionId)
    patch.name = input.name
  }
  if (input.description !== undefined)
    patch.description = input.description || null
  if (input.coverColor !== undefined)
    patch.coverColor = input.coverColor || null
  if (input.private !== undefined) patch.private = input.private

  const [updated] = await db
    .update(collections)
    .set(patch)
    .where(
      and(
        eq(collections.id, input.collectionId),
        eq(collections.userId, userId)
      )
    )
    .returning()

  return updated
}

export async function deleteCollection(
  userId: string,
  rawCollectionId: string
): Promise<{ success: true }> {
  await requireOwnedCollection(userId, rawCollectionId)
  await db
    .delete(collections)
    .where(
      and(eq(collections.id, rawCollectionId), eq(collections.userId, userId))
    )

  return { success: true }
}

/** Resolve a user's library entry for an AniList id, or null. */
async function findEntryId(
  userId: string,
  anilistId: number
): Promise<string | null> {
  const [entry] = (await db
    .select({ id: animeEntries.id })
    .from(animeEntries)
    .where(
      and(
        eq(animeEntries.userId, userId),
        eq(animeEntries.anilistId, anilistId)
      )
    )
    .limit(1)) as ({ id: string } | undefined)[]

  return entry?.id ?? null
}

export async function addAnimeToCollection(
  userId: string,
  rawInput: unknown
): Promise<{ success: true }> {
  const input = entryRefSchema.parse(rawInput)
  await requireOwnedCollection(userId, input.collectionId)

  const entryId = await findEntryId(userId, input.anilistId)
  if (!entryId) {
    // Collections are a view over the library, not a parallel list: there is
    // nothing to point at until the anime is tracked.
    throw new Error("Add this anime to your library first")
  }

  await db
    .insert(collectionEntries)
    .values({ collectionId: input.collectionId, entryId })
    .onConflictDoNothing()

  await db
    .update(collections)
    .set({ updatedAt: new Date() })
    .where(eq(collections.id, input.collectionId))

  return { success: true }
}

export async function removeAnimeFromCollection(
  userId: string,
  rawInput: unknown
): Promise<{ success: true }> {
  const input = entryRefSchema.parse(rawInput)
  await requireOwnedCollection(userId, input.collectionId)

  const entryId = await findEntryId(userId, input.anilistId)
  if (entryId) {
    await db
      .delete(collectionEntries)
      .where(
        and(
          eq(collectionEntries.collectionId, input.collectionId),
          eq(collectionEntries.entryId, entryId)
        )
      )
  }

  return { success: true }
}
