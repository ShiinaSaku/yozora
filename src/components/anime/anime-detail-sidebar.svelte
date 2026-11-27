<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Calendar03Icon,
    Globe02Icon,
    LinkSquare01Icon,
    RadioIcon,
  } from "@hugeicons/core-free-icons"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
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
</script>

<div class="flex flex-col gap-6">
  {#if anime.nextAiring}
    <Card variant="success" size="sm">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div
            class="flex size-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500"
          >
            <HugeiconsIcon icon={RadioIcon} size={15} strokeWidth={2} />
          </div>
          <span
            class="text-xs font-bold text-emerald-600 dark:text-emerald-400"
          >
            Episode {anime.nextAiring.episode} Broadcasting
          </span>
        </div>
        <Badge variant="success">
          {formatCountdownRemaining(anime.nextAiring.timeUntilAiring)}
        </Badge>
      </div>
      {#if timezone.isClient}
        <div
          class="flex flex-col gap-1 border-t border-emerald-500/15 pt-2 text-xs text-muted-foreground"
        >
          <div class="flex items-center gap-1.5 font-medium text-foreground">
            <HugeiconsIcon icon={Calendar03Icon} size={12} strokeWidth={2} />
            <span>{formatAiringSchedule(anime.nextAiring.airingAt)}</span>
          </div>
          <span
            class="flex items-center gap-1 font-mono text-xs text-muted-foreground"
          >
            <HugeiconsIcon icon={Globe02Icon} size={10} strokeWidth={2} />
            Adjusted to {timezone.timeZone}
          </span>
        </div>
      {/if}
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
                {#if platform.icon}
                  <BrandIcon name={platform.icon} class="size-4 shrink-0" />
                {:else}
                  <HugeiconsIcon icon={Globe02Icon} size={15} strokeWidth={2} />
                {/if}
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
