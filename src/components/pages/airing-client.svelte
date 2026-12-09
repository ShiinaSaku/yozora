<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Calendar03Icon,
    Globe02Icon,
    RadioIcon,
    Search01Icon,
    Time02Icon,
  } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Input } from "@/lib/components/ui/input"
  import { Link } from "@/lib/components/ui/link"
  import {
    formatAiringSchedule,
    formatCountdownRemaining,
  } from "@/lib/utils/date"
  import { createUserTimezone } from "@/lib/utils/user-timezone.svelte"
  import { watchAiringClock } from "@/lib/utils/airing-clock"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { AiringScheduleItem } from "@/lib/types/anime"

  let {
    items = [],
    initialNow,
  }: {
    items?: AiringScheduleItem[]
    initialNow: number
  } = $props()

  const timezone = createUserTimezone()

  let currentTime = $state(untrack(() => initialNow))
  let filterQuery = $state("")

  const filteredItems = $derived(
    filterQuery
      ? items.filter((item) =>
          item.media.title.toLowerCase().includes(filterQuery.toLowerCase())
        )
      : items
  )

  onMount(() => watchAiringClock((now) => (currentTime = now)))
</script>

<div
  id="airing-radar-container"
  class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6"
>
  <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
    <div class="flex items-center gap-3">
      <div
        class="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500 shadow-xs"
      >
        <HugeiconsIcon
          icon={RadioIcon}
          size={22}
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
      <div>
        <div class="flex items-center gap-2">
          <h1
            id="airing-page-title"
            class="text-2xl font-black tracking-tight text-foreground sm:text-3xl"
          >
            Airing Radar
          </h1>
          <span class="relative flex size-2" aria-hidden="true">
            <span
              class="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping"
            ></span>
            <span
              class="relative inline-flex size-2 rounded-full bg-emerald-500"
            ></span>
          </span>
        </div>
        <div class="mt-0.5 flex flex-wrap items-center gap-2">
          <p class="text-xs text-muted-foreground">
            {filteredItems.length} broadcasts scheduled
          </p>
          {#if timezone.isClient}
            <span
              class="hidden text-xs text-border sm:inline"
              aria-hidden="true"
            >
              ·
            </span>
            <span
              class="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 font-mono text-xs text-muted-foreground"
            >
              <HugeiconsIcon
                icon={Globe02Icon}
                size={11}
                strokeWidth={2}
                aria-hidden="true"
              />
              {timezone.timeZone}
            </span>
          {/if}
        </div>
      </div>
    </div>

    <div class="relative w-full sm:w-64">
      <HugeiconsIcon
        icon={Search01Icon}
        size={14}
        strokeWidth={2}
        class="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id="airing-search-input"
        name="airing-search"
        type="search"
        aria-label="Search airing anime"
        autocomplete="off"
        placeholder="Search airing anime..."
        bind:value={filterQuery}
        class="h-11 rounded-xl border-border/50 bg-card/60 ps-8.5 backdrop-blur-md sm:h-9"
      />
    </div>
  </div>

  {#if filteredItems.length === 0}
    <div
      class="flex flex-col items-center gap-2 py-24 text-center text-sm text-muted-foreground"
    >
      <p class="font-semibold">No airing anime matched your search</p>
      <button
        id="clear-airing-filter-btn"
        type="button"
        onclick={() => (filterQuery = "")}
        class="min-h-11 cursor-pointer px-2 text-xs text-primary underline underline-offset-4"
      >
        Clear search query
      </button>
    </div>
  {:else}
    <div
      id="airing-schedule-grid"
      class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      {#each filteredItems as item, index (item.id)}
        {@const timeUntil = Math.max(0, item.airingAt - currentTime)}
        {@const countdownText = formatCountdownRemaining(timeUntil)}
        <Link
          id={`airing-card-${item.id}`}
          href={getAnimeUrl(item.media)}
          aria-label={`${item.media.title}, episode ${item.episode}`}
          aria-describedby={`remaining-${item.id}`}
          variant="card"
          class="group relative flex active:scale-95"
        >
          <div
            class="relative h-28 w-20 shrink-0 overflow-hidden rounded-2xl border border-border/50 bg-muted shadow-2xs transition-transform duration-300 group-hover:scale-102"
          >
            <Image
              src={item.media.coverMedium || item.media.cover}
              avifSrcSet={item.media.coverAvifSrcSet}
              webpSrcSet={item.media.coverWebpSrcSet}
              alt={item.media.title}
              fill
              priority={index === 0}
              loading={index < 6 ? "eager" : "lazy"}
              sizes="80px"
            />
            <div class="absolute top-1.5 left-1.5">
              <Badge variant="overlay">EP {item.episode}</Badge>
            </div>
          </div>

          <div class="flex min-w-0 flex-1 flex-col justify-between py-0.5">
            <div class="flex flex-col gap-1">
              <h3
                class="line-clamp-2 text-sm leading-snug font-bold text-foreground transition-colors group-hover:text-primary"
              >
                {item.media.title}
              </h3>
              <div
                class="flex items-center gap-2 font-mono text-xs text-muted-foreground"
              >
                <span>{item.media.format || "TV"}</span>
                {#if item.media.studios && item.media.studios.length > 0}
                  <span aria-hidden="true">·</span>
                  <span class="max-w-28 truncate">{item.media.studios[0]}</span>
                {/if}
              </div>
            </div>

            <div class="flex flex-col gap-1.5 border-t border-border/30 pt-2">
              <div class="flex items-center justify-between">
                <span
                  class="inline-flex items-center gap-1.5 font-numeric text-xs font-medium text-muted-foreground"
                >
                  <HugeiconsIcon
                    icon={Calendar03Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>
                    {timezone.isClient
                      ? formatAiringSchedule(item.airingAt)
                      : ""}
                  </span>
                </span>
              </div>

              <div class="flex items-center gap-1.5">
                <span
                  class={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-xs font-semibold tracking-tight tabular-nums shadow-2xs ${
                    timeUntil === 0
                      ? "border border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  <HugeiconsIcon
                    icon={Time02Icon}
                    size={12}
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                  <span id={`remaining-${item.id}`}>{countdownText}</span>
                </span>
              </div>
            </div>
          </div>
        </Link>
      {/each}
    </div>
  {/if}
</div>
