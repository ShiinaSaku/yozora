<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { LinkSquare01Icon } from "@hugeicons/core-free-icons"
  import PlatformIcon from "@/components/icons/platform-icon.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Card } from "@/lib/components/ui/card"
  import { groupAnimeExternalLinks } from "@/lib/platforms"
  import { getPlatformInfo } from "@/components/icons/platform-badge"
  import type { Anime, AnimeExternalLink } from "@/lib/types/anime"

  let {
    anime,
    externalLinks,
  }: {
    anime: Anime
    externalLinks?: AnimeExternalLink[]
  } = $props()

  const linkGroups = $derived(groupAnimeExternalLinks(externalLinks))
</script>

<section
  id="information"
  tabindex="-1"
  aria-labelledby="information-heading"
  class="flex scroll-mt-24 flex-col gap-6"
>
  <Card size="lg">
    <h2
      id="information-heading"
      class="text-sm font-bold tracking-wider text-muted-foreground uppercase"
    >
      Information
    </h2>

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

  {#each linkGroups as group (group.title)}
    <Card size="lg">
      <h3
        class="text-sm font-bold tracking-wider text-muted-foreground uppercase"
      >
        {group.title}
      </h3>
      <div class="flex flex-col gap-2">
        {#each group.links as link (link.id)}
          {@const platform = getPlatformInfo(link.site, link.url)}
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            class="group flex items-center justify-between rounded-xl border border-border/40 bg-muted/20 p-3 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-muted/50"
          >
            <div class="flex min-w-0 flex-1 items-center gap-2.5">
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
                class="min-w-0 truncate text-foreground transition-colors group-hover:text-primary"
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
  {/each}
</section>
