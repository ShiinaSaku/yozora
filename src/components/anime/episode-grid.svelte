<script lang="ts">
  /**
   * Per-episode watch grid.
   *
   * Shown inside the library save form, where the entry already exists — episode
   * rows hang off `anime_entries.id`, so there is nothing to toggle before the
   * anime is tracked.
   *
   * The grid is optimistic: a click paints immediately and is reverted if the
   * action fails. Progress is reported back to the parent so the numeric field
   * and the grid stay in step.
   */
  import { SvelteSet } from "svelte/reactivity"
  import { createMutation, createQuery } from "@tanstack/svelte-query"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { fetchEpisodeProgress } from "@/lib/api"
  import { Button } from "@/lib/components/ui/button"
  import {
    patchEntryInLibraryCache,
    queryClient,
    queryKeys,
  } from "@/lib/query/client"
  import type { AnimeEntry } from "@/lib/db/schema"
  import type { EpisodeRecord } from "@/lib/server/episodes"
  import { cn } from "@/lib/utils"

  type EntryProgress = Pick<AnimeEntry, "progress" | "status" | "completedAt">

  let {
    anilistId,
    totalEpisodes,
    onProgressChange,
  }: {
    anilistId: number
    /** Catalog episode count; 0 when the series is still airing or unknown. */
    totalEpisodes: number
    onProgressChange?: (result: EntryProgress) => void
  } = $props()

  const episodesKey = $derived(queryKeys.episodes(anilistId, totalEpisodes))

  const episodesQuery = createQuery(
    () => ({
      queryKey: episodesKey,
      queryFn: ({ signal }) =>
        fetchEpisodeProgress(anilistId, totalEpisodes, signal),
      staleTime: 5 * 60_000,
    }),
    () => queryClient
  )

  const watched = $derived.by(() => {
    const set = new SvelteSet<number>()
    for (const record of episodesQuery.data ?? []) {
      if (record.watched) set.add(record.episode)
    }
    return set
  })

  const loaded = $derived(!episodesQuery.isPending)

  function syncEntryProgressCache(result: EntryProgress) {
    onProgressChange?.(result)
    const updated = queryClient.setQueryData<AnimeEntry | null>(
      queryKeys.entry(anilistId),
      (prev) => (prev ? { ...prev, ...result } : prev)
    )
    if (updated) patchEntryInLibraryCache(queryClient, updated)
    else void queryClient.invalidateQueries({ queryKey: queryKeys.library })
  }

  const toggleMutation = createMutation(
    () => ({
      mutationKey: ["episode-progress", anilistId],
      mutationFn: async ({
        episode,
        next,
      }: {
        episode: number
        next: boolean
      }) => {
        const { data, error } = await actions.episodes.setWatched({
          anilistId,
          episode,
          watched: next,
        })
        if (error) throw new Error(error.message)
        return data
      },
      onMutate: async ({ episode, next }) => {
        await queryClient.cancelQueries({ queryKey: episodesKey })
        const previous = queryClient.getQueryData<EpisodeRecord[]>(episodesKey)
        queryClient.setQueryData<EpisodeRecord[]>(episodesKey, (old = []) => {
          const exists = old.some((item) => item.episode === episode)
          if (exists) {
            return old.map((item) =>
              item.episode === episode ? { ...item, watched: next } : item
            )
          }
          return [
            ...old,
            {
              episode,
              watched: next,
              note: null,
              watchedAt: null,
            },
          ]
        })
        return { previous }
      },
      onError: (error, _vars, context) => {
        if (context?.previous !== undefined) {
          queryClient.setQueryData(episodesKey, context.previous)
        }
        toast.error("Could not update episode", {
          description:
            error instanceof Error && error.message
              ? error.message
              : "Please try again.",
        })
      },
      onSuccess: (data) => {
        syncEntryProgressCache(data)
      },
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: episodesKey })
      },
    }),
    () => queryClient
  )

  const setUpToMutation = createMutation(
    () => ({
      mutationKey: ["episode-progress", anilistId],
      mutationFn: async (episode: number) => {
        const { data, error } = await actions.episodes.setProgressUpTo({
          anilistId,
          episode,
        })
        if (error) throw new Error(error.message)
        return { episode, result: data }
      },
      onMutate: async (episode) => {
        await queryClient.cancelQueries({ queryKey: episodesKey })
        const previous = queryClient.getQueryData<EpisodeRecord[]>(episodesKey)
        const targetMax = Math.max(visibleCount, episode)
        queryClient.setQueryData<EpisodeRecord[]>(episodesKey, (old = []) => {
          const byEp = new Map(old.map((rec) => [rec.episode, rec]))
          const next: EpisodeRecord[] = []
          for (let ep = 1; ep <= targetMax; ep++) {
            const existing = byEp.get(ep)
            next.push(
              existing
                ? { ...existing, watched: ep <= episode }
                : {
                    episode: ep,
                    watched: ep <= episode,
                    note: null,
                    watchedAt: null,
                  }
            )
          }
          return next
        })
        return { previous }
      },
      onError: (error, _episode, context) => {
        if (context?.previous !== undefined) {
          queryClient.setQueryData(episodesKey, context.previous)
        }
        toast.error("Could not update progress", {
          description:
            error instanceof Error && error.message
              ? error.message
              : "Please try again.",
        })
      },
      onSuccess: ({ episode, result }) => {
        syncEntryProgressCache(result)
        toast.success(`Marked ${episode} episode${episode === 1 ? "" : "s"}`, {
          description: "Episode list updated.",
        })
      },
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: episodesKey })
      },
    }),
    () => queryClient
  )

  const busy = $derived(toggleMutation.isPending || setUpToMutation.isPending)

  // Render at least a sensible run of buttons when the total is unknown (airing
  // shows): the grid extends one past the highest watched episode.
  const visibleCount = $derived(
    totalEpisodes > 0
      ? totalEpisodes
      : Math.max(12, Math.max(0, ...watched) + 1)
  )
  const watchedCount = $derived(watched.size)

  function toggle(episode: number) {
    if (busy) return
    toggleMutation.mutate({ episode, next: !watched.has(episode) })
  }

  function setProgressTo(episode: number) {
    if (busy) return
    setUpToMutation.mutate(episode)
  }
</script>

<div class="flex flex-col gap-3">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <p class="text-xs text-muted-foreground">
      {watchedCount} of {totalEpisodes > 0 ? totalEpisodes : "?"} episodes marked
      watched
    </p>
    <div class="flex items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="min-h-11 sm:min-h-0"
        disabled={busy || watchedCount === 0}
        onclick={() => void setProgressTo(0)}
      >
        Clear
      </Button>
      {#if totalEpisodes > 0}
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="min-h-11 sm:min-h-0"
          disabled={busy || watchedCount === totalEpisodes}
          onclick={() => void setProgressTo(totalEpisodes)}
        >
          Mark all
        </Button>
      {/if}
    </div>
  </div>

  {#if !loaded}
    <div
      class="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 sm:grid-cols-10"
      aria-hidden="true"
    >
      {#each Array.from({ length: Math.min(visibleCount, 20) }, (_, i) => i) as i (i)}
        <div class="h-11 animate-pulse rounded-md bg-muted/60 sm:h-8"></div>
      {/each}
    </div>
  {:else}
    <div
      class="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 sm:grid-cols-10"
      role="group"
      aria-label="Mark watched episodes"
    >
      {#each Array.from({ length: visibleCount }, (_, i) => i + 1) as episode (episode)}
        {@const isWatched = watched.has(episode)}
        <button
          type="button"
          onclick={() => void toggle(episode)}
          disabled={busy}
          aria-pressed={isWatched}
          aria-label={`Episode ${episode}${isWatched ? ", watched" : ""}`}
          class={cn(
            "flex h-11 cursor-pointer items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors sm:h-8",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            isWatched
              ? "border-primary/50 bg-primary/15 text-primary"
              : "border-border bg-background text-muted-foreground hover:bg-muted",
            busy && "opacity-60"
          )}
        >
          {episode}
        </button>
      {/each}
    </div>
  {/if}
</div>
