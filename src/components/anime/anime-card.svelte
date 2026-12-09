<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Add01Icon, StarIcon } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Card } from "@/lib/components/ui/card"
  import { Link } from "@/lib/components/ui/link"
  import {
    ANIME_CARD_SIZES,
    buildFallbackCoverSrcSet,
  } from "@/lib/media-assets"
  import { formatAnimeCardMeta } from "@/lib/utils/display"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { Anime } from "@/lib/types/anime"

  let {
    anime,
    onSaveClick,
    priority = false,
    eager = false,
    showProgress,
    progress = 0,
    totalEpisodes,
    personalScore,
  }: {
    anime: Anime
    onSaveClick?: (anime: Anime) => void
    priority?: boolean
    eager?: boolean
    showProgress?: boolean
    progress?: number
    totalEpisodes?: number
    personalScore?: number | null
  } = $props()

  const animeHref = $derived(getAnimeUrl(anime))

  const coverSrcSet = $derived(buildFallbackCoverSrcSet(anime))
  const cardMeta = $derived(formatAnimeCardMeta(anime.year, anime.episodes))
  let brokenCoverSrc = $state<string | null>(null)
  const coverSrc = $derived(anime.coverLarge || anime.cover)
  const isCoverBroken = $derived(!coverSrc || brokenCoverSrc === coverSrc)

  const progressWidth = $derived(
    `${Math.min(
      100,
      Math.round(
        ((progress || 0) / (totalEpisodes || anime.episodes || 1)) * 100
      )
    )}%`
  )
</script>

<Card id={`anime-card-${anime.id}`} variant="interactive" size="none">
  <div class="relative aspect-3/4 w-full overflow-hidden bg-muted">
    <Link
      href={animeHref}
      aria-label={anime.title}
      class="absolute inset-0 block size-full"
    >
      {#if isCoverBroken}
        <div
          class="grid size-full place-items-center bg-muted/80"
          aria-hidden="true"
        >
          <span
            class="font-mono text-xs font-semibold tracking-wider text-muted-foreground/50 uppercase"
          >
            No Cover
          </span>
        </div>
      {:else}
        <picture class="contents">
          {#if anime.coverAvifSrcSet}
            <source
              srcset={anime.coverAvifSrcSet}
              sizes={ANIME_CARD_SIZES}
              type="image/avif"
            />
          {/if}
          {#if anime.coverWebpSrcSet}
            <source
              srcset={anime.coverWebpSrcSet}
              sizes={ANIME_CARD_SIZES}
              type="image/webp"
            />
          {/if}
          <img
            src={coverSrc}
            srcset={coverSrcSet}
            alt={anime.title}
            width={230}
            height={345}
            loading={priority || eager ? "eager" : "lazy"}
            fetchpriority={priority ? "high" : undefined}
            decoding={priority ? "sync" : "async"}
            sizes={ANIME_CARD_SIZES}
            onerror={() => (brokenCoverSrc = coverSrc)}
            class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </picture>
      {/if}

      <div
        class="absolute inset-0 bg-linear-to-t from-background/90 via-background/20 to-transparent opacity-60 transition-opacity group-hover:opacity-80"
      ></div>
    </Link>

    <div
      class="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-1 sm:inset-x-2.5 sm:top-2.5 sm:gap-1.5"
    >
      <div class="flex min-w-0 flex-1 items-center gap-1.5">
        {#if anime.format}
          <Badge
            variant="overlay"
            class="max-w-full justify-start px-2 sm:px-2.5"
          >
            <span class="min-w-0 truncate">{anime.format}</span>
          </Badge>
        {/if}
      </div>

      {#if anime.score > 0}
        <div
          class="flex shrink-0 items-center gap-1 rounded-md bg-background/90 px-1.5 py-0.5 text-xs font-bold text-amber-500 sm:px-2"
        >
          <HugeiconsIcon
            icon={StarIcon}
            size={12}
            strokeWidth={2.5}
            class="fill-amber-500 text-amber-500"
          />
          <span>{anime.score.toFixed(1)}</span>
        </div>
      {/if}
    </div>

    {#if onSaveClick}
      <div
        class="absolute right-2.5 bottom-2.5 z-10 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
      >
        <Button
          size="icon-sm"
          variant="overlay"
          class="max-sm:size-11"
          onclick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onSaveClick?.(anime)
          }}
          aria-label={`Add to Watchlist: ${anime.title}`}
        >
          <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={2.5} />
        </Button>
      </div>
    {/if}

    {#if showProgress}
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1.5 bg-muted"
      >
        <div
          class="h-full bg-primary transition-all duration-300"
          style:width={progressWidth}
        ></div>
      </div>
    {/if}
  </div>

  <div class="flex min-w-0 flex-1 flex-col justify-between p-3">
    <div class="min-w-0">
      <Link href={animeHref} class="block">
        <h3
          title={anime.title}
          class="line-clamp-2 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-primary"
        >
          {anime.title}
        </h3>
      </Link>
      {#if personalScore !== undefined}
        <p class="mt-1 text-xs font-medium text-muted-foreground tabular-nums">
          {personalScore === null
            ? "Not rated"
            : `Personal score ${(personalScore / 10).toFixed(1)}/10`}
        </p>
      {/if}
      {#if cardMeta}
        <p class="mt-1 truncate text-xs text-muted-foreground">
          {cardMeta}
        </p>
      {/if}
    </div>

    {#if anime.tags.length > 0}
      <div class="mt-2 flex min-w-0 flex-wrap gap-1.5">
        {#each anime.tags.slice(0, 2) as tag (tag)}
          <span
            class="max-w-full truncate text-xs font-semibold text-foreground/85 transition-colors group-hover:text-foreground"
          >
            #{tag}
          </span>
        {/each}
      </div>
    {/if}
  </div>
</Card>
