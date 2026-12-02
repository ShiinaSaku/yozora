import { defineAction, ActionError } from "astro:actions"
import type { ActionAPIContext } from "astro:actions"
import { z } from "astro/zod"
import { requireSession, requireUserId } from "@/lib/server/auth"
import {
  addAnimeToCollection,
  createCollection,
  deleteCollection,
  removeAnimeFromCollection,
  updateCollection,
} from "@/lib/server/collections"
import { setEpisodeWatched, setProgressUpTo } from "@/lib/server/episodes"
import { getUserAnimeList } from "@/lib/anilist"
import {
  changePassword,
  revokeOtherSessions,
  revokeSession,
  startEmailChange,
  verifyEmailChange,
} from "@/lib/server/clerk-account"
import { parseMalExport } from "@/lib/import/mal"
import { importAniListEntries, importMalEntries } from "@/lib/server/import"
import {
  deleteEntry,
  incrementProgress,
  upsertEntry,
} from "@/lib/server/entries"
import {
  deleteUserData,
  getMyProfile,
  updateProfile,
} from "@/lib/server/profile"

// All mutations are auth-gated Astro Actions, called from Svelte islands via
// `import { actions } from "astro:actions"`. Reads never go through here —
// pages fetch in frontmatter and client refetches use JSON API endpoints
// under src/pages/api/.

function requireAuth(context: ActionAPIContext): Promise<string> {
  return requireUserId(context.locals as never)
}

function toActionError(error: unknown): ActionError {
  if (error instanceof ActionError) return error
  const message =
    error instanceof Error ? error.message : "Something went wrong"
  return new ActionError({
    code: message === "Unauthorized" ? "UNAUTHORIZED" : "INTERNAL_SERVER_ERROR",
    message,
  })
}

/**
 * Drop cached copies of a profile page and its JSON endpoint.
 *
 * `/u/[handle]` is edge-cached for an hour by a route rule. Without this, a
 * privacy flip (public -> private) kept serving the still-public copy until the
 * TTL expired, and a handle rename left the old URL alive. Purging is
 * best-effort: the database write already succeeded and is authoritative, so a
 * purge failure must not fail the user's save.
 */
async function purgeProfileCache(
  context: ActionAPIContext,
  ...handles: Array<string | null | undefined>
): Promise<void> {
  const cache = context.cache
  if (!cache?.enabled) return

  const paths = new Set<string>()
  for (const handle of handles) {
    if (!handle) continue
    const encoded = encodeURIComponent(handle.toLowerCase())
    paths.add(`/u/${encoded}`)
    paths.add(`/api/profile/${encoded}`)
  }
  if (paths.size === 0) return

  try {
    await Promise.all([...paths].map((path) => cache.invalidate({ path })))
  } catch (error) {
    console.warn(
      "[profile] cache purge failed:",
      error instanceof Error ? error.message : error
    )
  }
}

export const server = {
  library: {
    upsertEntry: defineAction({
      input: z.object({
        anilistId: z.number().int().positive(),
        status: z.enum([
          "watching",
          "completed",
          "planning",
          "paused",
          "dropped",
          "rewatching",
        ]),
        progress: z.number().int().min(0).default(0),
        totalEpisodes: z.number().int().min(0).optional().nullable(),
        score: z.number().int().min(0).max(100).optional().nullable(),
        favorite: z.boolean().default(false),
        private: z.boolean().default(false),
        notes: z.string().max(1000).optional().nullable(),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await upsertEntry(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    incrementProgress: defineAction({
      input: z.object({ anilistId: z.number().int().positive() }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await incrementProgress(userId, input.anilistId)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    deleteEntry: defineAction({
      input: z.object({ anilistId: z.number().int().positive() }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await deleteEntry(userId, input.anilistId)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },

  // Account security, on our own surface. Each of these deliberately goes
  // through Clerk's Backend API so Clerk stays an identity provider rather than
  // a UI we embed: the settings page renders these forms itself.
  account: {
    changePassword: defineAction({
      accept: "json",
      input: z.object({
        currentPassword: z.string().min(1).max(200),
        newPassword: z.string().min(8).max(200),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireUserId(context.locals as never)
          return await changePassword(
            userId,
            input.currentPassword,
            input.newPassword
          )
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    startEmailChange: defineAction({
      accept: "json",
      input: z.object({ email: z.email() }),
      handler: async (input, context) => {
        try {
          const userId = await requireUserId(context.locals as never)
          return await startEmailChange(userId, input.email)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    verifyEmailChange: defineAction({
      accept: "json",
      input: z.object({
        emailId: z.string().min(1),
        code: z.string().min(1).max(20),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireUserId(context.locals as never)
          return await verifyEmailChange(userId, input.emailId, input.code)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    revokeSession: defineAction({
      accept: "json",
      input: z.object({ sessionId: z.string().min(1) }),
      handler: async (input, context) => {
        try {
          await requireUserId(context.locals as never)
          return await revokeSession(input.sessionId)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    revokeOtherSessions: defineAction({
      handler: async (_input, context) => {
        try {
          const { userId, sessionId } = await requireSession(
            context.locals as never
          )
          return await revokeOtherSessions(userId, sessionId)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },

  // Migrating a list is the moment a tracker either earns a user or loses them,
  // so both sources are first-class. AniList is read by username (its public
  // GraphQL needs no OAuth); MyAnimeList has no such endpoint, so the user's
  // `animelist.xml` export is parsed instead.
  importLibrary: {
    fromAniList: defineAction({
      accept: "json",
      input: z.object({ username: z.string().trim().min(1).max(50) }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          const entries = await getUserAnimeList(input.username)
          if (entries.length === 0) {
            throw new ActionError({
              code: "NOT_FOUND",
              message:
                "No public anime list found for that AniList username. Check the spelling, or make the list public.",
            })
          }
          return await importAniListEntries(userId, entries)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    fromMal: defineAction({
      accept: "json",
      input: z.object({ xml: z.string().min(1).max(8_000_000) }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          const entries = parseMalExport(input.xml)
          return await importMalEntries(userId, entries)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },

  // Per-episode tracking. These keep `anime_entries.progress` derived from the
  // episode rows, so the grid and the progress counter can never disagree.
  episodes: {
    setWatched: defineAction({
      accept: "json",
      input: z.object({
        anilistId: z.number().int().positive(),
        episode: z.number().int().min(1).max(10_000),
        watched: z.boolean(),
        note: z.string().max(500).optional().nullable(),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await setEpisodeWatched(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    setProgressUpTo: defineAction({
      accept: "json",
      input: z.object({
        anilistId: z.number().int().positive(),
        episode: z.number().int().min(0).max(10_000),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await setProgressUpTo(userId, input.anilistId, input.episode)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },

  collections: {
    create: defineAction({
      accept: "json",
      input: z.object({
        name: z.string().min(1).max(60),
        description: z.string().max(500).optional().nullable(),
        coverColor: z.string().optional().nullable(),
        private: z.boolean().default(false),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await createCollection(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    update: defineAction({
      accept: "json",
      input: z.object({
        collectionId: z.uuid(),
        name: z.string().min(1).max(60).optional(),
        description: z.string().max(500).optional().nullable(),
        coverColor: z.string().optional().nullable(),
        private: z.boolean().optional(),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await updateCollection(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    remove: defineAction({
      accept: "json",
      input: z.object({ collectionId: z.uuid() }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await deleteCollection(userId, input.collectionId)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    addEntry: defineAction({
      accept: "json",
      input: z.object({
        collectionId: z.uuid(),
        anilistId: z.number().int().positive(),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await addAnimeToCollection(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    removeEntry: defineAction({
      accept: "json",
      input: z.object({
        collectionId: z.uuid(),
        anilistId: z.number().int().positive(),
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          return await removeAnimeFromCollection(userId, input)
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },

  profile: {
    update: defineAction({
      accept: "json",
      input: z.object({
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
      }),
      handler: async (input, context) => {
        try {
          const userId = await requireAuth(context)
          const before = await getMyProfile(userId)
          const updated = await updateProfile(userId, input)
          // A visibility flip or handle rename must not leave a cached copy of
          // the previous state serving for up to an hour.
          await purgeProfileCache(context, before?.handle, updated.handle)
          return updated
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),

    deleteData: defineAction({
      handler: async (_input, context) => {
        try {
          const userId = await requireAuth(context)
          const before = await getMyProfile(userId)
          const result = await deleteUserData(userId)
          // The profile row is gone, so any cached copy would 404-then-serve.
          await purgeProfileCache(context, before?.handle)
          return result
        } catch (error) {
          throw toActionError(error)
        }
      },
    }),
  },
}
