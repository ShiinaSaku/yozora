<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    ArrowUpDownIcon,
    ArrowUpRight01Icon,
    CdIcon,
    Loading03Icon,
    MusicNote01Icon,
    NextIcon,
    PauseIcon,
    PlayIcon,
    PreviousIcon,
    Search01Icon,
    ShuffleIcon,
  } from "@hugeicons/core-free-icons"
  import { createTable, type SortingState } from "@tanstack/svelte-table"
  import { toast } from "svelte-sonner"
  import ThemeVideoPlayer from "@/components/anime/theme-video-player.svelte"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import Image from "@/components/ui/image.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Card } from "@/lib/components/ui/card"
  import { Input } from "@/lib/components/ui/input"
  import { authStore } from "@/lib/auth-client"
  import {
    RADIO_STATIONS,
    type RadioStationId,
    type RadioTrack,
  } from "@/lib/radio"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import {
    buildRadioQueueRows,
    radioQueueTableColumns,
    radioQueueTableFeatures,
  } from "@/lib/tables/radio-queue-table"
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
  let queueFilter = $state("")
  let queueSorting = $state<SortingState>([])
  let currentKey = $state<string | null>(
    untrack(() => initialTracks[0]?.key ?? null)
  )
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

  const queueRowsData = $derived(buildRadioQueueRows(visibleTracks))

  const queueTable = createTable({
    features: radioQueueTableFeatures,
    columns: radioQueueTableColumns,
    get data() {
      return queueRowsData
    },
    state: {
      get globalFilter() {
        return queueFilter
      },
      get sorting() {
        return queueSorting
      },
    },
    onSortingChange: (updater) => {
      queueSorting =
        typeof updater === "function" ? updater(queueSorting) : updater
    },
    globalFilterFn: "includesString",
  })

  const activeQueueSorting = $derived(queueTable.atoms.sorting.get())
  const queueRows = $derived(queueTable.getRowModel().rows)
  const queueTracks = $derived(queueRows.map((row) => row.original.track))

  const currentTrack = $derived(
    visibleTracks.find((item) => item.key === currentKey) ??
      queueTracks[0] ??
      visibleTracks[0] ??
      null
  )

  const queuePosition = $derived.by(() => {
    if (!currentTrack || queueTracks.length === 0) return 0
    const idx = queueTracks.findIndex((item) => item.key === currentTrack.key)
    return idx >= 0 ? idx + 1 : 0
  })

  function getQueueAriaSort(
    columnId: string
  ): "ascending" | "descending" | "none" | undefined {
    const match = activeQueueSorting.find((item) => item.id === columnId)
    if (!match) return "none"
    return match.desc ? "descending" : "ascending"
  }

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
    queueFilter = ""

    if (tracksByStation[nextStation]) {
      currentKey = tracksByStation[nextStation]?.[0]?.key ?? null
      return
    }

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
      const fetched = payload.tracks ?? []
      tracksByStation = {
        ...tracksByStation,
        [nextStation]: fetched,
      }
      currentKey = fetched[0]?.key ?? null
    } catch (err) {
      toast.error("Station unavailable", {
        description:
          err instanceof Error ? err.message : "Could not load tracks.",
      })
    } finally {
      loadingStation = false
    }
  }

  function playTrackByKey(trackKey: string) {
    if (currentTrack?.key === trackKey) {
      videoStage?.togglePaused()
      return
    }
    currentKey = trackKey
  }

  function stepQueue(delta: number) {
    const list = queueTracks.length > 0 ? queueTracks : visibleTracks
    if (list.length <= 1) return
    const idx = currentTrack
      ? list.findIndex((item) => item.key === currentTrack.key)
      : -1
    const base = idx >= 0 ? idx : 0
    const nextIdx = (base + delta + list.length) % list.length
    currentKey = list[nextIdx]?.key ?? null
  }

  function playNext() {
    stepQueue(1)
  }

  function playPrev() {
    stepQueue(-1)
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
        Stream continuous creditless anime themes sourced from
        <a
          href="https://animethemes.moe"
          target="_blank"
          rel="noopener noreferrer"
          class="mx-1 inline-flex items-center gap-1 font-medium text-foreground/90 underline-offset-4 hover:underline"
        >
          <BrandIcon name="animeThemes" class="size-3.5 shrink-0" />
          <span>AnimeThemes</span>
        </a>
        with audio-only fallback and OS lock-screen media controls.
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
              currentKey = null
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
          currentKey = null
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
                class="inline-flex max-w-full min-w-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span class="min-w-0 truncate">{currentTrack.animeTitle}</span>
                <HugeiconsIcon
                  icon={ArrowUpRight01Icon}
                  size={12}
                  strokeWidth={2}
                  class="shrink-0"
                />
              </a>
            </div>
          </div>

          <div class="hidden items-center gap-2 sm:flex">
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

      <Card
        size="none"
        class="flex flex-col overflow-hidden border-border/60 bg-card/80 shadow-xs"
      >
        <div class="flex flex-col gap-3 border-b border-border/50 px-4 py-3.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <HugeiconsIcon
                icon={MusicNote01Icon}
                size={15}
                strokeWidth={2}
                class="text-primary"
                aria-hidden="true"
              />
              <span class="text-sm font-bold text-foreground">Up Next</span>
            </div>
            <Badge variant="tag" class="tabular-nums">
              {queuePosition} / {queueRows.length}
            </Badge>
          </div>

          <div class="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              size={14}
              strokeWidth={2}
              class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="radio-queue-filter"
              name="queueFilter"
              type="search"
              bind:value={queueFilter}
              placeholder="Filter tracks or anime..."
              aria-label="Filter queue"
              class="h-8 bg-background/60 pl-8 text-xs"
            />
          </div>
        </div>

        <div class="max-h-[34rem] overflow-y-auto">
          <table class="w-full table-fixed border-collapse text-left">
            <caption class="sr-only">Up Next radio tracks queue</caption>
            <thead
              class="sticky top-0 z-10 border-b border-border/50 bg-card/95 backdrop-blur-sm"
            >
              {#each queueTable.getHeaderGroups() as headerGroup (headerGroup.id)}
                <tr>
                  {#each headerGroup.headers as header (header.id)}
                    {@const isSortable = header.column.getCanSort()}
                    {@const sortDir = activeQueueSorting.find(
                      (item) => item.id === header.column.id
                    )}
                    <th
                      scope="col"
                      aria-sort={isSortable
                        ? getQueueAriaSort(header.column.id)
                        : undefined}
                      class={cn(
                        "px-3.5 py-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase",
                        header.column.id === "code" && "w-16 text-right"
                      )}
                    >
                      {#if isSortable}
                        <button
                          type="button"
                          onclick={header.column.getToggleSortingHandler()}
                          class={cn(
                            "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded px-1 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-6",
                            header.column.id === "code" && "ml-auto"
                          )}
                        >
                          <span>{header.column.columnDef.header}</span>
                          {#if sortDir}
                            <HugeiconsIcon
                              icon={sortDir.desc
                                ? ArrowDown01Icon
                                : ArrowUp01Icon}
                              size={12}
                              strokeWidth={2.2}
                              class="text-primary"
                              aria-hidden="true"
                            />
                          {:else}
                            <HugeiconsIcon
                              icon={ArrowUpDownIcon}
                              size={11}
                              strokeWidth={2}
                              class="opacity-45"
                              aria-hidden="true"
                            />
                          {/if}
                        </button>
                      {:else}
                        <span>{header.column.columnDef.header}</span>
                      {/if}
                    </th>
                  {/each}
                </tr>
              {/each}
            </thead>

            <tbody class="divide-y divide-border/40">
              {#if queueRows.length === 0}
                <tr>
                  <td
                    colspan="2"
                    class="px-4 py-10 text-center text-xs text-muted-foreground"
                  >
                    No tracks match "{queueFilter}".
                  </td>
                </tr>
              {:else}
                {#each queueRows as row (row.original.key)}
                  {@const item = row.original}
                  {@const current = currentTrack?.key === item.key}
                  <tr
                    class={cn(
                      "transition-colors hover:bg-muted/50",
                      current && "bg-primary/10"
                    )}
                  >
                    <td class="p-0">
                      <button
                        type="button"
                        aria-current={current ? "true" : undefined}
                        onclick={() => playTrackByKey(item.key)}
                        class="flex w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden px-3.5 py-2.5 text-left focus-visible:bg-muted/60 focus-visible:outline-none"
                      >
                        <div
                          class="relative size-11 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
                        >
                          <Image
                            src={item.track.animeCover}
                            alt=""
                            fill
                            sizes="44px"
                            variant="thumb"
                          />
                        </div>
                        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span
                            class={cn(
                              "min-w-0 truncate text-xs leading-tight font-bold",
                              current ? "text-primary" : "text-foreground"
                            )}
                          >
                            {item.title}
                          </span>
                          <span
                            class="min-w-0 truncate text-[11px] leading-tight text-muted-foreground"
                          >
                            {item.animeTitle}
                          </span>
                        </div>
                      </button>
                    </td>
                    <td
                      class="w-16 cursor-pointer px-3.5 py-2.5 text-right align-middle"
                      onclick={() => playTrackByKey(item.key)}
                    >
                      <span
                        class={cn(
                          "inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors",
                          current
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {item.code}
                      </span>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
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
