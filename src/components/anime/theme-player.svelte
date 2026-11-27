<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { CdIcon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Card } from "@/lib/components/ui/card"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"
  import ThemeVideoPlayer from "./theme-video-player.svelte"
  import type { AnimeTheme } from "@/lib/types/anime"

  let {
    themes,
    animeTitle = "Anime",
    animeCover = "/favicon-512.png",
  }: {
    themes: AnimeTheme[]
    animeTitle?: string
    animeCover?: string
  } = $props()

  let activeTab = $state<"OP" | "ED">("OP")
  let activeTheme = $state<AnimeTheme | null>(null)
  let isPlaying = $state(false)

  const openings = $derived(themes.filter((theme) => theme.type === "OP"))
  const endings = $derived(themes.filter((theme) => theme.type === "ED"))
  const currentList = $derived(activeTab === "OP" ? openings : endings)

  const currentIndex = $derived(
    currentList.findIndex((theme) => theme.id === activeTheme?.id)
  )
  const hasNext = $derived(
    currentIndex >= 0 && currentIndex < currentList.length - 1
  )
  const hasPrev = $derived(currentIndex > 0)

  const activeVideoNode = $derived(
    activeTheme?.entries[0]?.video || activeTheme?.entries[0]?.videos?.[0]
  )
  const videoUrl = $derived(activeVideoNode?.link || "")

  function playNext() {
    if (hasNext) activeTheme = currentList[currentIndex + 1]
  }

  function playPrev() {
    if (hasPrev) activeTheme = currentList[currentIndex - 1]
  }

  function selectTheme(theme: AnimeTheme) {
    if (activeTheme?.id !== theme.id) activeTheme = theme
  }

  /**
   * Switching tabs starts a new list, so the previous selection no longer
   * belongs to it: stop playback and close the player instead of leaving the
   * other tab's theme mounted under the new track list.
   */
  function setTab(tab: "OP" | "ED") {
    if (tab === activeTab) return
    activeTab = tab
    activeTheme = null
    isPlaying = false
  }

  function hasVideo(theme: AnimeTheme) {
    const node = theme.entries[0]?.video || theme.entries[0]?.videos?.[0]
    return Boolean(node?.link)
  }
</script>

{#snippet equalizerBars(playing: boolean)}
  <div class="flex h-3.5 items-end gap-0.5 px-0.5" aria-hidden="true">
    <span
      class={cn(
        "w-0.5 rounded-full bg-current transition-all duration-300",
        playing ? "h-3.5 animate-pulse" : "h-1"
      )}
    ></span>
    <span
      class={cn(
        "w-0.5 rounded-full bg-current transition-all duration-300",
        playing ? "h-2.5 animate-pulse delay-100" : "h-1.5"
      )}
    ></span>
    <span
      class={cn(
        "w-0.5 rounded-full bg-current transition-all duration-300",
        playing ? "h-3 animate-pulse delay-200" : "h-1"
      )}
    ></span>
  </div>
{/snippet}

{#snippet trackRow(theme: AnimeTheme)}
  {@const playable = hasVideo(theme)}
  {@const current = activeTheme?.id === theme.id}
  {@const playing = isPlaying && current}
  <button
    type="button"
    disabled={!playable}
    class={cn(
      "group flex w-full items-center justify-between rounded-2xl border p-3 text-left transition-colors duration-200 select-none disabled:cursor-not-allowed sm:p-3.5",
      current
        ? "border-primary/60 bg-primary/10 shadow-sm ring-1 ring-primary/20"
        : playable
          ? "cursor-pointer border-border/40 bg-card hover:border-primary/40 hover:bg-muted/30 hover:shadow-xs active:scale-95"
          : "border-border/20 bg-muted/10 opacity-50"
    )}
    onclick={() => playable && selectTheme(theme)}
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <div
        class={cn(
          "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl font-mono text-xs font-bold transition-all duration-300",
          current
            ? cn(
                "scale-105 text-white ring-1 ring-white/25",
                theme.type === "OP"
                  ? "bg-linear-to-br from-sky-400 via-primary to-fuchsia-500 shadow-md"
                  : "bg-linear-to-br from-emerald-400 via-teal-500 to-cyan-500 shadow-md"
              )
            : "bg-muted text-muted-foreground group-hover:bg-muted/70 group-hover:text-foreground"
        )}
      >
        {#if current}
          {@render equalizerBars(playing)}
        {:else}
          {theme.type}{theme.sequence || 1}
        {/if}
      </div>

      <div class="flex min-w-0 flex-col">
        <div class="flex items-center gap-2">
          <span
            class="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary"
          >
            {theme.title || `${theme.type} ${theme.sequence || 1}`}
          </span>
          {#if theme.entries[0]?.version && theme.entries[0].version > 1}
            <span
              class="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-xs font-bold text-muted-foreground"
            >
              v{theme.entries[0].version}
            </span>
          {/if}
        </div>
        {#if theme.artists.length > 0}
          <span class="truncate text-xs text-muted-foreground">
            {theme.artists.join(", ")}
          </span>
        {/if}
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      {#if playable}
        <span
          class={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
            current
              ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
              : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
          )}
          aria-hidden="true"
        >
          <HugeiconsIcon
            icon={current && playing ? PauseIcon : PlayIcon}
            size={13}
            strokeWidth={2.5}
            class={!playing ? "ml-0.5" : ""}
          />
          <span class="xs:inline hidden">
            {current && playing ? "Playing" : "Play"}
          </span>
        </span>
      {:else}
        <span class="text-xs text-muted-foreground">No stream</span>
      {/if}
    </div>
  </button>
{/snippet}

{#if themes.length > 0}
  <Card variant="large" size="none">
    <div class="border-b border-border/40 px-6 pt-6 pb-4">
      <div
        class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div class="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <div
            class="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <HugeiconsIcon icon={CdIcon} size={18} strokeWidth={2} />
          </div>
          <span>Official Themes & Soundtracks</span>
          <Badge variant="tag">{themes.length} Tracks</Badge>
        </div>

        <div class={segmentedControlRootClassName}>
          <button
            type="button"
            onclick={() => setTab("OP")}
            aria-current={activeTab === "OP" ? "page" : undefined}
            class={cn(
              segmentedControlItemVariants({ size: "sm", state: "current" }),
              "font-bold"
            )}
          >
            Openings ({openings.length})
          </button>
          <button
            type="button"
            onclick={() => setTab("ED")}
            aria-current={activeTab === "ED" ? "page" : undefined}
            class={cn(
              segmentedControlItemVariants({ size: "sm", state: "current" }),
              "font-bold"
            )}
          >
            Endings ({endings.length})
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-5 p-4 sm:p-6">
      {#if activeTheme && videoUrl}
        {#key activeTheme.id}
          <ThemeVideoPlayer
            {activeTheme}
            {videoUrl}
            {animeCover}
            {animeTitle}
            onClose={() => {
              activeTheme = null
              isPlaying = false
            }}
            onPlayNext={hasNext ? playNext : undefined}
            onPlayPrev={hasPrev ? playPrev : undefined}
            {hasNext}
            {hasPrev}
            onPlayingChange={(playing) => (isPlaying = playing)}
          />
        {/key}
      {/if}

      <div class="flex flex-col gap-2">
        {#each currentList as theme (theme.id)}
          {@render trackRow(theme)}
        {/each}
      </div>
    </div>
  </Card>
{/if}
