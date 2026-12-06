<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Calendar03Icon,
    Globe02Icon,
    LinkSquare01Icon,
  } from "@hugeicons/core-free-icons"
  import PlatformIcon from "@/components/icons/platform-icon.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Card } from "@/lib/components/ui/card"
  import { getPlatformInfo } from "@/components/icons/platform-badge"
  import {
    formatAiringSchedule,
    formatCountdownRemaining,
  } from "@/lib/utils/date"
  import { createUserTimezone } from "@/lib/utils/user-timezone.svelte"
  import type { Anime, AnimeExternalLink } from "@/lib/types/anime"

  let {
    anime,
    externalLinks,
  }: {
    anime: Anime
    externalLinks?: AnimeExternalLink[]
  } = $props()

  const timezone = createUserTimezone()

  // Server data carries `timeUntilAiring` (a snapshot); after hydration the
  // countdown is recomputed from the absolute airing timestamp so it keeps
  // ticking without refetching the page.
  let remaining = $state(
    untrack(() => Math.max(0, anime.nextAiring?.timeUntilAiring ?? 0))
  )

  const countdownLabel = $derived(
    remaining <= 0 ? "Airing now" : formatCountdownRemaining(remaining)
  )

  onMount(() => {
    const airingAt = anime.nextAiring?.airingAt
    if (!airingAt) return

    const update = () => {
      remaining = Math.max(0, Math.round(airingAt - Date.now() / 1000))
    }

    update()
    const timer = setInterval(update, 30_000)
    return () => clearInterval(timer)
  })
</script>

<div class="flex flex-col gap-6">
  {#if anime.nextAiring}
    <Card
      variant="success"
      size="sm"
      class="relative overflow-hidden font-numeric"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-2xl"
      ></div>

      <div class="relative flex flex-col gap-3">
        <div class="flex items-center gap-2">
          <span class="relative flex size-2.5 shrink-0" aria-hidden="true">
            <span
              class="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70"
            ></span>
            <span
              class="relative inline-flex size-2.5 rounded-full bg-emerald-500"
            ></span>
          </span>
          <span
            class="text-[11px] font-semibold tracking-[0.08em] text-emerald-600 uppercase dark:text-emerald-400"
          >
            Episode {anime.nextAiring.episode} Broadcasting
          </span>
        </div>

        <span
          class="font-mono text-2xl leading-none font-bold tracking-[-0.03em] text-emerald-600 tabular-nums dark:text-emerald-300"
        >
          {countdownLabel}
        </span>

        {#if timezone.isClient}
          <div
            class="flex flex-col gap-1.5 border-t border-emerald-500/15 pt-2.5 text-xs"
          >
            <span
              class="flex items-center gap-1.5 font-numeric text-[13px] font-semibold text-foreground"
            >
              <HugeiconsIcon
                icon={Calendar03Icon}
                size={13}
                strokeWidth={2}
                class="shrink-0 text-emerald-500"
              />
              {formatAiringSchedule(anime.nextAiring.airingAt)}
            </span>
            <span
              class="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground"
            >
              <HugeiconsIcon
                icon={Globe02Icon}
                size={11}
                strokeWidth={2}
                class="shrink-0"
              />
              {timezone.timeZone}
            </span>
          </div>
        {/if}
      </div>
    </Card>
  {/if}

  <Card size="lg">
    <h3
      class="text-sm font-bold tracking-wider text-muted-foreground uppercase"
    >
      Information
    </h3>

    <div class="flex flex-col gap-3 text-sm">
      <div class="flex justify-between border-b border-border/30 py-1">
        <span class="text-muted-foreground">Format</span>
        <span class="font-semibold text-foreground">
          {anime.format || "TV"}
        </span>
      </div>
      <div class="flex justify-between border-b border-border/30 py-1">
        <span class="text-muted-foreground">Episodes</span>
        <span class="font-semibold text-foreground">
          {anime.episodes || "Unknown"}
        </span>
      </div>
      <div class="flex justify-between border-b border-border/30 py-1">
        <span class="text-muted-foreground">Episode Duration</span>
        <span class="font-semibold text-foreground">
          {anime.duration ? `${anime.duration} mins` : "—"}
        </span>
      </div>
      <div class="flex justify-between border-b border-border/30 py-1">
        <span class="text-muted-foreground">Status</span>
        <span class="font-semibold text-foreground capitalize">
          {anime.status?.toLowerCase().replace("_", " ") || "—"}
        </span>
      </div>
      <div class="flex justify-between border-b border-border/30 py-1">
        <span class="text-muted-foreground">Release Year</span>
        <span class="font-semibold text-foreground">{anime.year}</span>
      </div>
      {#if anime.favourites}
        <div class="flex justify-between border-b border-border/30 py-1">
          <span class="text-muted-foreground">Favorites</span>
          <span class="font-semibold text-rose-500">
            ♥ {anime.favourites.toLocaleString("en-US")}
          </span>
        </div>
      {/if}
    </div>

    {#if anime.tags.length > 0}
      <div class="flex flex-col gap-2 pt-2">
        <span class="text-xs font-semibold text-muted-foreground uppercase">
          Genres
        </span>
        <div class="flex flex-wrap gap-1.5">
          {#each anime.tags as tag (tag)}
            <Badge variant="secondary">{tag}</Badge>
          {/each}
        </div>
      </div>
    {/if}
  </Card>

  {#if externalLinks && externalLinks.length > 0}
    <Card size="lg">
      <h3
        class="text-sm font-bold tracking-wider text-muted-foreground uppercase"
      >
        Official & Streaming Links
      </h3>
      <div class="flex flex-col gap-2">
        {#each externalLinks as link (link.id)}
          {@const platform = getPlatformInfo(link.site, link.url)}
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            class="group flex items-center justify-between rounded-xl border border-border/40 bg-muted/20 p-3 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-muted/50"
          >
            <div class="flex min-w-0 items-center gap-2.5">
              <div
                class="flex size-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105 {platform.bgClass}"
              >
                <PlatformIcon
                  icon={platform.icon}
                  faviconUrl={platform.faviconUrl}
                  class="size-4"
                />
              </div>
              <span
                class="truncate text-foreground transition-colors group-hover:text-primary"
              >
                {platform.name || link.site}
              </span>
            </div>
            <HugeiconsIcon
              icon={LinkSquare01Icon}
              size={14}
              strokeWidth={2}
              class="shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
            />
          </a>
        {/each}
      </div>
    </Card>
  {/if}
</div>
