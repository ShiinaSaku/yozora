<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Add01Icon, StarIcon } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Card } from "@/lib/components/ui/card"
  import { Link } from "@/lib/components/ui/link"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { Anime } from "@/lib/types/anime"

  let {
    anime,
    onSaveClick,
    showProgress,
    progress = 0,
    totalEpisodes,
  }: {
    anime: Anime
    onSaveClick?: (anime: Anime) => void
    showProgress?: boolean
    progress?: number
    totalEpisodes?: number
  } = $props()

  const animeHref = $derived(getAnimeUrl(anime))

  const coverSrcSet = $derived.by(() => {
    const candidates = [
      anime.coverMedium && `${anime.coverMedium} 100w`,
      anime.coverLarge && `${anime.coverLarge} 230w`,
      anime.coverExtraLarge && `${anime.coverExtraLarge} 460w`,
    ].filter(Boolean)

    return candidates.length > 1 ? candidates.join(", ") : undefined
  })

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
      <picture class="contents">
        {#if anime.coverAvifSrcSet}
          <source
            srcset={anime.coverAvifSrcSet}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
            type="image/avif"
          />
        {/if}
        {#if anime.coverWebpSrcSet}
          <source
            srcset={anime.coverWebpSrcSet}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
            type="image/webp"
          />
        {/if}
        <img
          src={anime.coverLarge || anime.cover}
          srcset={coverSrcSet}
          alt={anime.title}
          width={230}
          height={345}
          loading="lazy"
          decoding="async"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
          class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </picture>

      <div
        class="absolute inset-0 bg-linear-to-t from-background/90 via-background/20 to-transparent opacity-60 transition-opacity group-hover:opacity-80"
      ></div>
    </Link>

    <div
      class="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap gap-1.5"
    >
      {#if anime.format}
        <Badge variant="overlay">{anime.format}</Badge>
      {/if}
    </div>

    {#if anime.score > 0}
      <div
        class="pointer-events-none absolute top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-md bg-background/90 px-2 py-0.5 text-xs font-bold text-amber-500"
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

    {#if onSaveClick}
      <div
        class="absolute right-2.5 bottom-2.5 z-10 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
      >
        <Button
          size="icon-sm"
          variant="overlay"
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

  <div class="flex flex-1 flex-col justify-between p-3">
    <div>
      <Link href={animeHref}>
        <h3
          class="line-clamp-2 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-primary"
        >
          {anime.title}
        </h3>
      </Link>
      <p class="mt-1 text-xs text-muted-foreground">
        {anime.year}
        {anime.episodes ? `· ${anime.episodes} eps` : ""}
      </p>
    </div>

    {#if anime.tags.length > 0}
      <div class="mt-2 flex flex-wrap gap-1.5">
        {#each anime.tags.slice(0, 2) as tag (tag)}
          <span
            class="text-xs font-semibold text-foreground/85 transition-colors group-hover:text-foreground"
          >
            #{tag}
          </span>
        {/each}
      </div>
    {/if}
  </div>
</Card>
