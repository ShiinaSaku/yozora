<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Add01Icon, StarIcon, Video02Icon } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import ShareButton from "@/lib/components/ui/share-button.svelte"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { Anime } from "@/lib/types/anime"

  let {
    anime,
    onSaveClick,
    onTrailerClick,
  }: {
    anime: Anime
    onSaveClick: () => void
    onTrailerClick?: () => void
  } = $props()
</script>

<div
  class="relative w-full overflow-hidden border-b border-border/50 bg-background"
>
  <div
    class="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
  >
    {#if anime.banner}
      {#if anime.bannerAvif || anime.bannerWebp}
        <picture class="contents">
          {#if anime.bannerAvif}
            <source srcset={anime.bannerAvif} type="image/avif" />
          {/if}
          {#if anime.bannerWebp}
            <source srcset={anime.bannerWebp} type="image/webp" />
          {/if}
          <Image
            src={anime.banner}
            alt={anime.title}
            fill
            priority
            sizes="100vw"
            variant="heroBanner"
          />
        </picture>
      {:else}
        <Image
          src={anime.banner}
          alt={anime.title}
          fill
          priority
          sizes="100vw"
          variant="heroBanner"
        />
      {/if}
      <div
        class="absolute inset-x-0 top-0 z-10 h-28 bg-linear-to-b from-background/90 via-background/40 to-transparent"
      ></div>
      <div
        class="absolute inset-0 z-10 hidden bg-linear-to-r from-background via-background/55 to-transparent md:block"
      ></div>
      <div
        class="absolute inset-0 z-10 bg-linear-to-t from-background via-background/55 to-transparent dark:via-background/70"
      ></div>
      <div
        class="pointer-events-none absolute inset-0 z-10 opacity-20 mix-blend-multiply dark:opacity-35 dark:mix-blend-screen"
        style={`background: radial-gradient(circle 800px at 70% 20%, ${anime.accent}45, transparent 70%)`}
      ></div>
    {:else}
      <Image
        src={anime.coverExtraLarge || anime.coverLarge || anime.cover}
        alt=""
        fill
        priority
        sizes="100vw"
        variant="heroBlur"
      />
      <div
        class="pointer-events-none absolute inset-0 z-10 opacity-30 mix-blend-multiply dark:opacity-45 dark:mix-blend-color-dodge"
        style={`background: radial-gradient(ellipse 90% 70% at 50% 20%, ${anime.accent}50, transparent 80%)`}
      ></div>
      <div
        class="absolute inset-0 z-10 bg-linear-to-t from-background via-background/80 to-background/30"
      ></div>
      <div
        class="absolute inset-x-0 top-0 z-10 h-28 bg-linear-to-b from-background/90 via-background/50 to-transparent"
      ></div>
    {/if}
  </div>

  <div
    class="relative z-10 container mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 pt-8 pb-8 text-center sm:gap-8 sm:px-6 sm:pt-14 sm:pb-12 md:flex-row md:items-start md:text-left lg:gap-10"
  >
    <div
      class="relative h-64 w-44 shrink-0 overflow-hidden rounded-2xl border border-black/10 bg-muted shadow-2xl transition-transform duration-300 hover:scale-105 sm:h-84 sm:w-60 dark:border-white/15"
      style={`box-shadow: 0 25px 50px -12px ${anime.accent}40, 0 0 0 1px rgba(255,255,255,0.12)`}
    >
      {#if anime.coverAvifSrcSet || anime.coverWebpSrcSet}
        <picture class="contents">
          {#if anime.coverAvifSrcSet}
            <source
              srcset={anime.coverAvifSrcSet}
              sizes="(max-width: 640px) 176px, 240px"
              type="image/avif"
            />
          {/if}
          {#if anime.coverWebpSrcSet}
            <source
              srcset={anime.coverWebpSrcSet}
              sizes="(max-width: 640px) 176px, 240px"
              type="image/webp"
            />
          {/if}
          <Image
            src={anime.coverLarge || anime.cover}
            alt={anime.title}
            fill
            priority
            sizes="(max-width: 640px) 176px, 240px"
            class="object-cover"
          />
        </picture>
      {:else}
        <Image
          src={anime.coverLarge || anime.cover}
          alt={anime.title}
          fill
          priority
          sizes="(max-width: 640px) 176px, 240px"
          class="object-cover"
        />
      {/if}
      {#if anime.score > 0}
        <div
          class="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/75 px-2.5 py-1 text-xs font-black text-amber-400 shadow-xs backdrop-blur-md sm:text-sm"
        >
          <HugeiconsIcon
            icon={StarIcon}
            size={14}
            strokeWidth={2.5}
            class="fill-amber-400 text-amber-400"
          />
          <span>{anime.score.toFixed(1)}</span>
        </div>
      {/if}
    </div>

    <div
      class="flex max-w-3xl flex-1 flex-col items-center gap-3 sm:gap-4 md:items-start"
    >
      <div
        class="flex flex-wrap items-center justify-center gap-2 md:justify-start"
      >
        <Badge variant="hero">{anime.format || "TV"}</Badge>
        {#if anime.status}
          <Badge variant="secondary">
            {anime.status.charAt(0).toUpperCase() +
              anime.status.slice(1).toLowerCase().replace("_", " ")}
          </Badge>
        {/if}
        <span class="font-mono text-xs font-semibold text-muted-foreground/90">
          {anime.year}
          {anime.episodes ? ` · ${anime.episodes} eps` : ""}
          {anime.duration ? ` · ${anime.duration}m` : ""}
        </span>
      </div>

      <h1
        class="text-2xl leading-snug font-black tracking-tight text-balance text-foreground sm:text-4xl md:text-5xl"
      >
        {anime.title}
      </h1>

      {#if anime.subtitle || anime.titles?.native}
        <div
          class="flex flex-wrap items-center justify-center gap-2 text-sm font-medium text-muted-foreground/90 sm:text-base md:justify-start"
        >
          {#if anime.subtitle}
            <span class="line-clamp-1 leading-snug">{anime.subtitle}</span>
          {/if}
          {#if anime.subtitle && anime.titles?.native}
            <span class="opacity-40">·</span>
          {/if}
          {#if anime.titles?.native}
            <span
              class="font-japanese text-xs tracking-wide text-muted-foreground/75 sm:text-sm"
            >
              {anime.titles.native}
            </span>
          {/if}
        </div>
      {/if}

      {#if anime.studios && anime.studios.length > 0}
        <div
          class="flex items-center gap-2 text-xs font-medium text-muted-foreground/90"
        >
          <HugeiconsIcon
            icon={Video02Icon}
            size={15}
            strokeWidth={2}
            class="text-primary"
          />
          <span>
            Studio:
            <strong class="font-semibold text-foreground">
              {anime.studios.join(", ")}
            </strong>
          </span>
        </div>
      {/if}

      <div
        class="flex w-full flex-col items-stretch gap-2.5 pt-3 sm:w-auto sm:flex-row sm:items-center sm:gap-3 sm:pt-4"
      >
        <div class="interactive-press w-full sm:w-auto">
          <Button size="hero" class="w-full sm:w-auto" onclick={onSaveClick}>
            <HugeiconsIcon
              icon={Add01Icon}
              size={17}
              strokeWidth={2.5}
              data-icon="inline-start"
            />
            Track in Watchlist
          </Button>
        </div>

        {#if anime.trailer && onTrailerClick}
          <div class="interactive-press w-full sm:w-auto">
            <Button
              variant="hero-outline"
              size="hero"
              class="w-full sm:w-auto"
              onclick={onTrailerClick}
            >
              <HugeiconsIcon
                icon={Video02Icon}
                size={17}
                strokeWidth={2}
                data-icon="inline-start"
                class="text-primary"
              />
              Watch Trailer
            </Button>
          </div>
        {/if}

        <ShareButton
          title={anime.title}
          text={`Discover ${anime.title} on Yozora!`}
          url={getAnimeUrl(anime)}
          size="hero"
          variant="outline"
          className="w-full sm:w-auto"
          showLabel
        />
      </div>
    </div>
  </div>
</div>
