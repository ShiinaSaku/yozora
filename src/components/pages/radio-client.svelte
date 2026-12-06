<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowUpRight01Icon,
    CdIcon,
    Loading03Icon,
    MusicNote01Icon,
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    ShuffleIcon,
  } from "@hugeicons/core-free-icons"
  import { toast } from "svelte-sonner"
  import ThemeVideoPlayer from "@/components/anime/theme-video-player.svelte"
  import Image from "@/components/ui/image.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Card } from "@/lib/components/ui/card"
  import { authStore } from "@/lib/clerk-client"
  import {
    RADIO_STATIONS,
    type RadioStationId,
    type RadioTrack,
  } from "@/lib/radio"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"

  let {
    initialStation = "seasonal",
    initialTracks,
  }: {
    initialStation?: RadioStationId
    initialTracks: RadioTrack[]
  } = $props()

  const signedIn = $derived(Boolean($authStore.userId))

  let station = $state<RadioStationId>(untrack(() => initialStation))
  let tracksByStation = $state<Partial<Record<RadioStationId, RadioTrack[]>>>({
    [untrack(() => initialStation)]: untrack(() => initialTracks),
  })
  let loadingStation = $state(false)
  let typeFilter = $state<"ALL" | "OP" | "ED">("ALL")
  let shuffled = $state(false)
  let currentIndex = $state(0)
  let isPlaying = $state(false)
  let videoStage = $state<{ togglePaused: () => void } | null>(null)

  const rawTracks = $derived(tracksByStation[station] ?? [])

  const visibleTracks = $derived.by(() => {
    const filtered =
      typeFilter === "ALL"
        ? rawTracks
        : rawTracks.filter((item) => item.theme.type === typeFilter)

    if (!shuffled) return filtered

    // Deterministic spread using seeded swap so shuffling keeps queue stable
    // while toggling off returns to curated show ordering.
    const copy = [...filtered]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 7 + station.length * 13) % (i + 1)
      const temp = copy[i]!
      copy[i] = copy[j]!
      copy[j] = temp
    }
    return copy
  })

  const clampedIndex = $derived(
    visibleTracks.length === 0
      ? 0
      : Math.min(currentIndex, visibleTracks.length - 1)
  )
  const currentTrack = $derived(visibleTracks[clampedIndex] ?? null)

  async function selectStation(nextStation: RadioStationId) {
    if (nextStation === station || loadingStation) return
    if (nextStation === "library" && !signedIn) {
      toast.info("Sign in to listen to My Library Radio", {
        description:
          "Library Radio builds a continuous OP/ED mix from your watching and favorite anime.",
      })
      return
    }

    station = nextStation
    currentIndex = 0

    if (tracksByStation[nextStation]) return

    loadingStation = true
    try {
      const response = await fetch(
        `/api/radio?station=${encodeURIComponent(nextStation)}`
      )
      const payload = (await response.json()) as {
        tracks?: RadioTrack[]
        error?: string
      }
      if (!response.ok) {
        throw new Error(payload.error || "Could not load radio station")
      }
      tracksByStation = {
        ...tracksByStation,
        [nextStation]: payload.tracks ?? [],
      }
    } catch (err) {
      toast.error("Station unavailable", {
        description:
          err instanceof Error ? err.message : "Could not load tracks.",
      })
    } finally {
      loadingStation = false
    }
  }

  function playIndex(idx: number) {
    if (visibleTracks.length === 0) return
    const nextIdx = (idx + visibleTracks.length) % visibleTracks.length
    if (nextIdx === clampedIndex) {
      videoStage?.togglePaused()
      return
    }
    currentIndex = nextIdx
  }

  function playNext() {
    if (visibleTracks.length <= 1) return
    currentIndex = (clampedIndex + 1) % visibleTracks.length
  }

  function playPrev() {
    if (visibleTracks.length <= 1) return
    currentIndex =
      (clampedIndex - 1 + visibleTracks.length) % visibleTracks.length
  }
</script>

<div class="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
  <div
    class="flex flex-col gap-5 border-b border-border/50 pb-6 lg:flex-row lg:items-end lg:justify-between"
  >
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2 text-xs font-semibold text-primary">
        <HugeiconsIcon icon={CdIcon} size={15} strokeWidth={2} />
        <span class="tracking-wider uppercase">Creditless Theme Radio</span>
      </div>
      <h1
        class="text-3xl leading-[1.08] font-black tracking-[-0.03em] text-foreground sm:text-4xl"
      >
        Nonstop 1080p Openings &amp; Endings
      </h1>
      <p class="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Stream continuous creditless anime themes sourced from AnimeThemes with
        audio-only fallback and OS lock-screen media controls.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <div
        class={cn(segmentedControlRootClassName, "max-w-full overflow-x-auto")}
        data-slot="g2-surface"
      >
        {#each ["ALL", "OP", "ED"] as filter (filter)}
          <button
            type="button"
            onclick={() => {
              typeFilter = filter as "ALL" | "OP" | "ED"
              currentIndex = 0
            }}
            aria-current={typeFilter === filter ? "page" : undefined}
            class={cn(
              segmentedControlItemVariants({ size: "sm", state: "current" }),
              "font-bold"
            )}
          >
            {filter === "ALL"
              ? "All Themes"
              : filter === "OP"
                ? "Openings"
                : "Endings"}
          </button>
        {/each}
      </div>

      <Button
        type="button"
        variant={shuffled ? "default" : "outline"}
        size="sm"
        aria-pressed={shuffled}
        onclick={() => {
          shuffled = !shuffled
          currentIndex = 0
        }}
        class="rounded-full px-3.5"
      >
        <HugeiconsIcon
          icon={ShuffleIcon}
          size={14}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        <span>Shuffle</span>
      </Button>
    </div>
  </div>

  <div
    role="tablist"
    aria-label="Radio stations"
    class="no-scrollbar flex items-center gap-2 overflow-x-auto"
  >
    {#each RADIO_STATIONS as item (item.id)}
      {@const active = station === item.id}
      <button
        type="button"
        role="tab"
        aria-selected={active}
        onclick={() => void selectStation(item.id)}
        class={cn(
          "interactive-press flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
          active
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-border/60 bg-card/70 text-muted-foreground hover:border-border hover:text-foreground"
        )}
      >
        <span>{item.label}</span>
        {#if item.id === "library" && !signedIn}
          <span class="opacity-70">(Sign in)</span>
        {/if}
      </button>
    {/each}
  </div>

  {#if loadingStation}
    <div
      class="flex flex-col items-center justify-center gap-3 rounded-3xl border border-border/50 bg-card/50 py-24"
    >
      <HugeiconsIcon
        icon={Loading03Icon}
        size={26}
        strokeWidth={2}
        class="animate-spin text-primary"
      />
      <p class="text-sm font-medium text-muted-foreground">
        Tuning station tracks from AnimeThemes...
      </p>
    </div>
  {:else if currentTrack}
    <div
      class="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start"
    >
      <div class="flex flex-col gap-4">
        {#key currentTrack.key}
          <ThemeVideoPlayer
            bind:this={videoStage}
            activeTheme={currentTrack.theme}
            videoUrl={currentTrack.videoUrl}
            fallbackVideoUrls={currentTrack.fallbackVideoUrls}
            audioUrl={currentTrack.audioUrl}
            animeCover={currentTrack.animeCover}
            animeArtwork={currentTrack.animeArtwork}
            animeTitle={currentTrack.animeTitle}
            allowClose={false}
            hasNext={visibleTracks.length > 1}
            hasPrev={visibleTracks.length > 1}
            onPlayNext={playNext}
            onPlayPrev={playPrev}
            onPlayingChange={(playing) => (isPlaying = playing)}
          />
        {/key}

        <div
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/50 bg-card/70 px-4 py-3"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-bold text-foreground">
                {currentTrack.theme.title || currentTrack.theme.slug}
              </p>
              <a
                href={currentTrack.animeUrl}
                class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span class="truncate">{currentTrack.animeTitle}</span>
                <HugeiconsIcon
                  icon={ArrowUpRight01Icon}
                  size={12}
                  strokeWidth={2}
                />
              </a>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={visibleTracks.length <= 1}
              onclick={playPrev}
            >
              <HugeiconsIcon icon={PreviousIcon} size={14} strokeWidth={2} />
            </Button>
            <Button
              type="button"
              size="sm"
              onclick={() => videoStage?.togglePaused()}
            >
              <HugeiconsIcon
                icon={isPlaying ? PauseIcon : PlayIcon}
                size={14}
                strokeWidth={2}
                data-icon="inline-start"
              />
              {isPlaying ? "Pause" : "Play"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={visibleTracks.length <= 1}
              onclick={playNext}
            >
              <HugeiconsIcon icon={NextIcon} size={14} strokeWidth={2} />
            </Button>
          </div>
        </div>
      </div>

      <Card class="flex flex-col overflow-hidden border-border/50 bg-card/75">
        <div
          class="flex items-center justify-between border-b border-border/40 px-4 py-3.5"
        >
          <div class="flex items-center gap-2">
            <HugeiconsIcon
              icon={MusicNote01Icon}
              size={15}
              strokeWidth={2}
              class="text-primary"
            />
            <span class="text-sm font-bold text-foreground">Up Next</span>
          </div>
          <Badge variant="tag" class="tabular-nums">
            {clampedIndex + 1} / {visibleTracks.length}
          </Badge>
        </div>

        <div
          class="flex max-h-[34rem] flex-col divide-y divide-border/30 overflow-y-auto"
        >
          {#each visibleTracks as track, index (track.key)}
            {@const current = index === clampedIndex}
            <button
              type="button"
              onclick={() => playIndex(index)}
              class={cn(
                "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
                current && "bg-primary/10"
              )}
            >
              <div
                class="relative size-11 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
              >
                <Image
                  src={track.animeCover}
                  alt=""
                  fill
                  sizes="44px"
                  variant="thumb"
                />
              </div>

              <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <div class="flex items-center gap-1.5">
                  <span
                    class={cn(
                      "truncate text-xs font-bold",
                      current ? "text-primary" : "text-foreground"
                    )}
                  >
                    {track.theme.title || track.theme.slug}
                  </span>
                  <span
                    class="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground"
                  >
                    {track.theme.type}{track.theme.sequence || 1}
                  </span>
                </div>
                <span class="truncate text-[11px] text-muted-foreground">
                  {track.animeTitle}
                </span>
              </div>
            </button>
          {/each}
        </div>
      </Card>
    </div>
  {:else}
    <Card class="p-10 text-center">
      <p class="text-sm font-medium text-muted-foreground">
        No playable themes matched this station filter yet.
      </p>
    </Card>
  {/if}
</div>
