<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { CdIcon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Card } from "@/lib/components/ui/card"
  import { Link } from "@/lib/components/ui/link"
  import Image from "@/components/ui/image.svelte"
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
    themesHref,
  }: {
    themes: AnimeTheme[]
    animeTitle?: string
    animeCover?: string
    /** Dedicated OP/ED page for this anime, when one exists. */
    themesHref?: string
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

  /** Turns AniThemes' episode ranges ("1-12", "1-", "13") into a tidy label. */
  function formatEpisodes(raw?: string): string | null {
    const value = raw?.trim()
    if (!value) return null

    const openEnded = /^(\d+)\s*-$/.exec(value)
    if (openEnded) return `EP ${openEnded[1]}+`

    const range = /^(\d+)\s*-\s*(\d+)$/.exec(value)
    if (range) {
      return range[1] === range[2]
        ? `EP ${range[1]}`
        : `EP ${range[1]}–${range[2]}`
    }

    return `EP ${value}`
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
  {@const version = theme.entries[0]?.version}
  {@const episodes = formatEpisodes(theme.entries[0]?.episodes)}
  <button
    type="button"
    disabled={!playable}
    aria-label={`${current && playing ? "Pause" : "Play"} ${theme.type}${theme.sequence ?? 1} — ${theme.title}`}
    class={cn(
      "group flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all duration-200 select-none sm:gap-3.5 sm:p-3",
      current
        ? "border-primary/50 bg-primary/10 shadow-sm ring-1 ring-primary/15"
        : playable
          ? "cursor-pointer border-border/40 bg-card hover:border-primary/40 hover:bg-muted/30 active:scale-[0.995]"
          : "border-border/20 bg-muted/10 opacity-60"
    )}
    onclick={() => playable && selectTheme(theme)}
  >
    <div
      class={cn(
        "relative size-11 shrink-0 overflow-hidden rounded-xl border",
        current ? "border-primary/40" : "border-border/40"
      )}
    >
      <Image src={animeCover} alt="" fill sizes="44px" variant="thumb" />
      <div
        class="absolute inset-0 bg-linear-to-t from-black/80 via-black/15 to-transparent"
        aria-hidden="true"
      ></div>
      <span
        class="absolute inset-x-0 bottom-0 flex items-center justify-center pb-1 text-white"
      >
        {#if current}
          {@render equalizerBars(playing)}
        {:else}
          <span class="font-mono text-[10px] font-bold tracking-wide">
            {theme.type}{theme.sequence || 1}
          </span>
        {/if}
      </span>
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <div class="flex min-w-0 items-center gap-1.5">
        <span
          class={cn(
            "truncate text-sm font-bold transition-colors",
            current
              ? "text-primary"
              : "text-foreground group-hover:text-primary"
          )}
        >
          {theme.title || `${theme.type} ${theme.sequence || 1}`}
        </span>
        {#if version && version > 1}
          <span
            class="shrink-0 rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground"
          >
            v{version}
          </span>
        {/if}
      </div>
      <span class="truncate text-xs text-muted-foreground">
        {theme.artists.length > 0
          ? theme.artists.join(", ")
          : "Unknown artist"}{#if episodes}
          <span class="text-border">·</span>
          {episodes}
        {/if}
      </span>
    </div>

    <span
      class={cn(
        "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
        current
          ? "bg-primary text-primary-foreground"
          : playable
            ? "bg-secondary text-secondary-foreground group-hover:bg-primary group-hover:text-primary-foreground"
            : "bg-muted text-muted-foreground"
      )}
      aria-hidden="true"
    >
      {#if playable}
        <HugeiconsIcon
          icon={current && playing ? PauseIcon : PlayIcon}
          size={14}
          strokeWidth={2.5}
          class={!playing ? "ml-0.5" : ""}
        />
      {:else}
        <span class="text-xs">—</span>
      {/if}
    </span>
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
          <span>Official Themes &amp; Soundtracks</span>
          <Badge variant="tag">{themes.length} Tracks</Badge>
          {#if themesHref}
            <Link
              href={themesHref}
              variant="primary"
              class="ml-1 hidden sm:inline-flex"
            >
              All themes →
            </Link>
          {/if}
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
