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
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { fetchEpisodeProgress } from "@/lib/api"
  import { Button } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"

  let {
    anilistId,
    totalEpisodes,
    onProgressChange,
  }: {
    anilistId: number
    /** Catalog episode count; 0 when the series is still airing or unknown. */
    totalEpisodes: number
    onProgressChange?: (progress: number) => void
  } = $props()

  // SvelteSet rather than a plain Set: membership is read from the template, so
  // mutations have to be observable. It is populated in place, never replaced.
  const watched = new SvelteSet<number>()
  let loaded = $state(false)
  let busy = $state(false)

  // Render at least a sensible run of buttons when the total is unknown (airing
  // shows): the grid extends one past the highest watched episode.
  const visibleCount = $derived(
    totalEpisodes > 0
      ? totalEpisodes
      : Math.max(12, Math.max(0, ...watched) + 1)
  )
  const watchedCount = $derived(watched.size)

  $effect(() => {
    const controller = new AbortController()
    fetchEpisodeProgress(anilistId, totalEpisodes, controller.signal)
      .then((records) => {
        watched.clear()
        for (const record of records) {
          if (record.watched) watched.add(record.episode)
        }
      })
      .catch(() => {
        // A failed load leaves the grid empty rather than blocking the form.
      })
      .finally(() => {
        if (!controller.signal.aborted) loaded = true
      })

    return () => controller.abort()
  })

  async function toggle(episode: number) {
    if (busy) return
    const next = !watched.has(episode)
    const previous = [...watched]

    if (next) watched.add(episode)
    else watched.delete(episode)

    busy = true
    try {
      const { data, error } = await actions.episodes.setWatched({
        anilistId,
        episode,
        watched: next,
      })
      if (error) throw new Error(error.message)
      onProgressChange?.(data.progress)
    } catch (error) {
      watched.clear()
      for (const value of previous) watched.add(value)
      toast.error("Could not update episode", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    } finally {
      busy = false
    }
  }

  async function setProgressTo(episode: number) {
    if (busy) return
    const previous = [...watched]
    watched.clear()
    for (let value = 1; value <= episode; value++) watched.add(value)

    busy = true
    try {
      const { data, error } = await actions.episodes.setProgressUpTo({
        anilistId,
        episode,
      })
      if (error) throw new Error(error.message)
      onProgressChange?.(data.progress)
      toast.success(`Marked ${episode} episode${episode === 1 ? "" : "s"}`, {
        description: "Episode list updated.",
      })
    } catch (error) {
      watched.clear()
      for (const value of previous) watched.add(value)
      toast.error("Could not update progress", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    } finally {
      busy = false
    }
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
          disabled={busy || watchedCount === totalEpisodes}
          onclick={() => void setProgressTo(totalEpisodes)}
        >
          Mark all
        </Button>
      {/if}
    </div>
  </div>

  {#if !loaded}
    <div class="grid grid-cols-8 gap-1.5 sm:grid-cols-10" aria-hidden="true">
      {#each Array.from({ length: Math.min(visibleCount, 20) }, (_, i) => i) as i (i)}
        <div class="h-8 animate-pulse rounded-md bg-muted/60"></div>
      {/each}
    </div>
  {:else}
    <div
      class="grid grid-cols-8 gap-1.5 sm:grid-cols-10"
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
            "flex h-8 cursor-pointer items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors",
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
