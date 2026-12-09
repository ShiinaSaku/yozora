import { QueryClient } from "@tanstack/svelte-query"
import type { LibraryData, ShelfEntry } from "@/lib/api"
import type { AnimeEntry } from "@/lib/db/schema"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      gcTime: 30 * 60_000,
      retry: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
    mutations: {
      retry: 0,
    },
  },
})

export const queryKeys = {
  library: ["library"] as const,
  entry: (anilistId: number) => ["entry", anilistId] as const,
  episodes: (anilistId: number, limit: number) =>
    ["episodes", anilistId, limit] as const,
  trending: ["trending"] as const,
  search: (query: string) => ["search", query.trim().toLowerCase()] as const,
  profileMe: ["profile", "me"] as const,
  batchAnime: (idsKey: string) => ["batch-anime", idsKey] as const,
}

/** Remove authenticated user-scoped caches on sign-out or full account wipe. */
export function clearUserQueryCache(client: QueryClient = queryClient): void {
  client.removeQueries({ queryKey: queryKeys.library })
  client.removeQueries({ queryKey: ["entry"] })
  client.removeQueries({ queryKey: ["episodes"] })
  client.removeQueries({ queryKey: queryKeys.profileMe })
}

/**
 * Optimistically increment progress for an anime in the cached library list.
 * Transitions to `"completed"` when a known total episode count is reached.
 */
export function applyOptimisticIncrement(
  data: LibraryData | undefined,
  anilistId: number
): LibraryData | undefined {
  if (!data) return data
  let changed = false
  const entries = data.entries.map((entry): ShelfEntry => {
    if (entry.anilistId !== anilistId) return entry
    changed = true
    const max = entry.totalEpisodes ?? 0
    const nextProgress =
      max > 0
        ? Math.max(entry.progress, Math.min(max, entry.progress + 1))
        : entry.progress + 1
    const nextStatus =
      max > 0 && nextProgress >= max ? "completed" : entry.status
    return {
      ...entry,
      progress: nextProgress,
      status: nextStatus,
    }
  })
  return changed ? { ...data, entries } : data
}

/** Sync a saved or updated entry into the cached `library` query immediately. */
export function patchEntryInLibraryCache(
  client: QueryClient,
  updated: Pick<
    AnimeEntry,
    "id" | "anilistId" | "status" | "progress" | "totalEpisodes" | "score"
  >
): void {
  client.setQueryData<LibraryData>(queryKeys.library, (prev) => {
    if (!prev) return prev
    const exists = prev.entries.some(
      (entry) => entry.anilistId === updated.anilistId
    )
    const nextEntry: ShelfEntry = {
      id: updated.id,
      anilistId: updated.anilistId,
      status: updated.status,
      progress: updated.progress,
      totalEpisodes: updated.totalEpisodes,
      score: updated.score,
    }
    const entries = exists
      ? prev.entries.map((entry) =>
          entry.anilistId === updated.anilistId ? nextEntry : entry
        )
      : [nextEntry, ...prev.entries]
    return { ...prev, entries }
  })
}

/** Remove an entry from the cached `library` and `entry` queries immediately. */
export function removeEntryFromQueryCache(
  client: QueryClient,
  anilistId: number
): void {
  client.setQueryData<AnimeEntry | null>(queryKeys.entry(anilistId), null)
  client.removeQueries({ queryKey: ["episodes", anilistId] })
  client.setQueryData<LibraryData>(queryKeys.library, (prev) => {
    if (!prev) return prev
    return {
      ...prev,
      entries: prev.entries.filter((entry) => entry.anilistId !== anilistId),
    }
  })
}
