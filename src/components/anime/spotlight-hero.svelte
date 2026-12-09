<script lang="ts">
  import { onMount } from "svelte"
  import type { Attachment } from "svelte/attachments"
  import Autoplay from "embla-carousel-autoplay"
  import Fade from "embla-carousel-fade"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    FireIcon,
    PauseIcon,
    PlayIcon,
    StarIcon,
    Video02Icon,
  } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Link } from "@/lib/components/ui/link"
  import * as Carousel from "@/lib/components/ui/carousel"
  import type { CarouselAPI } from "@/lib/components/ui/carousel/context"
  import {
    buildFallbackCoverSrcSet,
    SPOTLIGHT_POSTER_SIZES,
  } from "@/lib/media-assets"
  import { cleanPlainText } from "@/lib/utils/display"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { Anime } from "@/lib/types/anime"

  let {
    items,
    onSaveClick,
  }: {
    items: Anime[]
    onSaveClick?: (anime: Anime) => void
  } = $props()

  const FALLBACK_ACCENT = "#8b7cb8"

  const FORMAT_LABELS: Record<string, string> = {
    TV: "TV",
    TV_SHORT: "TV Short",
    MOVIE: "Film",
    SPECIAL: "Special",
    OVA: "OVA",
    ONA: "ONA",
    MUSIC: "Music",
  }

  const AUTOPLAY_MS = 6000

  let selected = $state(0)
  let api = $state.raw<CarouselAPI>()
  let trailerOpen = $state(false)
  let trailerAnime = $state<Anime | null>(null)
  let trailerDialogPromise = $state.raw<Promise<
    typeof import("./trailer-dialog.svelte").default
  > | null>(null)

  function openTrailer(anime: Anime) {
    trailerAnime = anime
    trailerDialogPromise ??= import("./trailer-dialog.svelte").then(
      (mod) => mod.default
    )
    trailerOpen = true
  }
  let reducedMotion = $state(false)
  let userPaused = $state(false)
  let inView = $state(true)
  let pageVisible = $state(true)
  let mounted = $state(false)
  let heroNode = $state<HTMLDivElement | null>(null)
  let brokenPosters = $state<Record<number, boolean>>({})

  const autoplayPlugin = Autoplay({
    delay: AUTOPLAY_MS,
    stopOnInteraction: false,
    stopOnMouseEnter: true,
    stopOnFocusIn: true,
    rootNode: () => heroNode,
  })
  const fadePlugin = Fade()

  const count = $derived(items.length)
  const currentIndex = $derived(
    count === 0 ? 0 : Math.min(Math.max(selected, 0), count - 1)
  )
  const current = $derived(count === 0 ? null : items[currentIndex])

  /** Artwork URL, best available size first. */
  function coverOf(anime: Anime): string {
    return anime.coverExtraLarge || anime.coverLarge || anime.cover
  }

  const cleanDescription = $derived(cleanPlainText(current?.description))

  const accent = $derived(
    current && /^#[0-9a-f]{6}$/i.test(current.accent)
      ? current.accent
      : FALLBACK_ACCENT
  )

  const autoplay = $derived(
    count > 1 &&
      !reducedMotion &&
      !userPaused &&
      !trailerOpen &&
      inView &&
      pageVisible
  )

  const metaParts = $derived(
    [
      current?.year && current.year > 0 ? String(current.year) : null,
      current?.format
        ? (FORMAT_LABELS[current.format] ?? current.format)
        : null,
      current?.episodes && current.episodes > 0
        ? current.episodes === 1
          ? "1 episode"
          : `${current.episodes.toLocaleString("en-US")} episodes`
        : null,
      current?.studios?.[0] ?? null,
    ].filter((part): part is string => Boolean(part))
  )

  $effect(() => {
    const carousel = api
    if (!carousel) return
    const sync = () => (selected = carousel.selectedScrollSnap())
    sync()
    carousel.on("select", sync).on("reInit", sync)
    return () => {
      carousel.off("select", sync).off("reInit", sync)
    }
  })

  $effect(() => {
    if (!api) return
    if (autoplay) autoplayPlugin.play()
    else autoplayPlugin.stop()
  })

  function handleKeydown(event: KeyboardEvent) {
    if (count < 2 || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    ) {
      return
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      api?.scrollPrev(true)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      api?.scrollNext(true)
    }
  }

  const observeSection: Attachment<HTMLElement> = (node) => {
    node.addEventListener("keydown", handleKeydown)

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting
          })
    observer?.observe(node)

    return () => {
      node.removeEventListener("keydown", handleKeydown)
      observer?.disconnect()
    }
  }

  onMount(() => {
    mounted = true
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const syncMotion = () => (reducedMotion = motion.matches)
    syncMotion()
    motion.addEventListener("change", syncMotion)

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden"
    }
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      motion.removeEventListener("change", syncMotion)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  })
</script>

{#if current}
  <Carousel.Root
    {@attach observeSection}
    opts={{
      loop: true,
      containScroll: false,
      breakpoints: {
        "(prefers-reduced-motion: reduce)": { duration: 0 },
      },
    }}
    plugins={[autoplayPlugin, fadePlugin]}
    setApi={(carousel) => (api = carousel)}
    aria-label="Spotlight featured anime"
    class="relative w-full"
  >
    <div
      bind:this={heroNode}
      class="relative isolate overflow-hidden rounded-3xl border border-border/50 bg-card shadow-sm sm:rounded-4xl"
    >
      <!-- Pure-CSS ambient layer: paints on frame 0 without sabotaging LCP or fetching a blurred extra cover. -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 -z-10"
      >
        <div
          class="absolute inset-0 transition-opacity duration-500"
          style={`background:
            radial-gradient(84% 108% at 86% 42%, ${accent}52, transparent 68%),
            radial-gradient(64% 84% at 12% 100%, ${accent}2e, transparent 70%),
            radial-gradient(48% 54% at 48% 8%, ${accent}1c, transparent 74%)`}
        ></div>
        <div
          class="absolute inset-0 bg-linear-to-t from-card via-card/75 to-card/15"
        ></div>
        <div
          class="absolute inset-0 hidden bg-linear-to-r from-card via-card/55 to-transparent md:block"
        ></div>
      </div>

      <div
        role="group"
        aria-roledescription="slide"
        aria-label={`${currentIndex + 1} of ${count}`}
        class="relative flex flex-col gap-6 p-5 sm:p-7 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10 md:p-9 lg:gap-12 lg:p-10"
      >
        <div
          aria-hidden="true"
          class="relative mx-auto w-36 sm:w-44 md:order-2 md:mx-6 md:w-56 lg:w-72"
        >
          <div
            class="absolute inset-0 translate-x-2 rotate-3 rounded-2xl border border-foreground/15 bg-card/65"
          ></div>
          <div
            class="overflow-hidden rounded-2xl bg-muted shadow-2xl ring-1 ring-foreground/10"
          >
            <Carousel.Content class="ms-0 touch-pan-y">
              {#each items as anime, i (anime.id)}
                {@const shouldRenderArt =
                  i === 0 ||
                  (mounted &&
                    (i <= 1 ||
                      i === currentIndex ||
                      i === (currentIndex + 1) % count ||
                      i === (currentIndex - 1 + count) % count))}
                <Carousel.Item class="aspect-2/3 ps-0">
                  {#if shouldRenderArt}
                    {@const posterSrc = coverOf(anime)}
                    {#if !posterSrc || brokenPosters[anime.id]}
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
                      <picture>
                        {#if anime.coverAvifSrcSet}<source
                            srcset={anime.coverAvifSrcSet}
                            sizes={SPOTLIGHT_POSTER_SIZES}
                            type="image/avif"
                          />{/if}
                        {#if anime.coverWebpSrcSet}<source
                            srcset={anime.coverWebpSrcSet}
                            sizes={SPOTLIGHT_POSTER_SIZES}
                            type="image/webp"
                          />{/if}
                        <img
                          src={posterSrc}
                          srcset={buildFallbackCoverSrcSet(anime)}
                          sizes={SPOTLIGHT_POSTER_SIZES}
                          alt=""
                          width="460"
                          height="690"
                          loading={i === 0 || mounted ? "eager" : "lazy"}
                          decoding={i === 0 ? "sync" : "async"}
                          fetchpriority={i === 0 ? "high" : "auto"}
                          draggable="false"
                          onerror={() => {
                            brokenPosters[anime.id] = true
                          }}
                          class="size-full object-cover"
                        />
                      </picture>
                    {/if}
                  {/if}
                </Carousel.Item>
              {/each}
            </Carousel.Content>
          </div>
        </div>

        <div class="flex min-w-0 flex-col items-start gap-3 md:order-1">
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] uppercase"
            >
              <HugeiconsIcon
                icon={FireIcon}
                size={14}
                strokeWidth={2}
                class="text-orange-500"
                aria-hidden="true"
              />Trending spotlight
            </span>
            {#if current.score > 0}
              <Badge
                variant="outline"
                class="border-border/50 bg-background/60 font-numeric font-semibold backdrop-blur-sm"
              >
                <HugeiconsIcon
                  icon={StarIcon}
                  size={11}
                  strokeWidth={2}
                  class="fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
                {current.score.toFixed(1)}
                <span class="sr-only">out of 10</span>
              </Badge>
            {/if}
          </div>

          <h2
            class="line-clamp-2 w-full max-w-2xl text-2xl leading-snug font-bold tracking-tight text-balance wrap-break-word text-foreground sm:text-3xl lg:text-5xl"
          >
            <Link href={getAnimeUrl(current)} variant="title">
              {current.title}
            </Link>
          </h2>

          {#if metaParts.length > 0}
            <p
              class="flex w-full max-w-full min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-numeric text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
            >
              {#each metaParts as part, partIndex (partIndex)}
                {#if partIndex > 0}
                  <span aria-hidden="true" class="text-border">·</span>
                {/if}
                <span class="max-w-full min-w-0 truncate">{part}</span>
              {/each}
            </p>
          {/if}

          {#if cleanDescription}
            <p
              class="line-clamp-2 w-full max-w-lg min-w-0 text-sm leading-relaxed text-pretty wrap-break-word text-muted-foreground sm:line-clamp-3"
            >
              {cleanDescription}
            </p>
          {/if}

          {#if current.tags.length > 0}
            <div class="hidden flex-wrap gap-1.5 pt-0.5 md:flex">
              {#each current.tags.slice(0, 3) as tag (tag)}
                <Badge
                  variant="outline"
                  class="max-w-full truncate border-border/50 bg-background/50 font-normal text-muted-foreground backdrop-blur-sm"
                >
                  {tag}
                </Badge>
              {/each}
            </div>
          {/if}

          <div class="flex flex-wrap items-center gap-2 pt-1.5 sm:gap-2.5">
            <Button
              href={getAnimeUrl(current)}
              size="lg"
              class="rounded-xl px-5 max-sm:min-h-11"
              aria-label={`Explore ${current.title}`}
            >
              <HugeiconsIcon
                icon={PlayIcon}
                size={14}
                strokeWidth={2}
                class="shrink-0 fill-current"
                data-icon="inline-start"
                aria-hidden="true"
              />
              Explore
            </Button>

            {#if onSaveClick}
              <Button
                type="button"
                variant="hero-outline"
                size="lg"
                class="max-sm:min-h-11"
                aria-label={`Add ${current.title} to your library`}
                onclick={() => onSaveClick?.(current)}
              >
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={15}
                  strokeWidth={2}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                Watchlist
              </Button>
            {/if}

            {#if current.trailer}
              <Button
                type="button"
                variant="ghost"
                size="lg"
                class="max-sm:min-h-11 max-sm:min-w-11"
                aria-label={`Watch the trailer for ${current.title}`}
                onclick={() => openTrailer(current)}
              >
                <HugeiconsIcon
                  icon={Video02Icon}
                  size={15}
                  strokeWidth={2}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                <span class="hidden sm:inline">Trailer</span>
              </Button>
            {/if}
          </div>
        </div>
      </div>

      {#if count > 1}
        <div
          class="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border/50 bg-card/80 px-4 py-2 sm:px-8"
        >
          <span
            aria-hidden="true"
            class="justify-self-start font-numeric text-xs font-medium text-muted-foreground tabular-nums"
          >
            {String(currentIndex + 1).padStart(2, "0")} / {String(
              count
            ).padStart(2, "0")}
          </span>
          <span
            class="sr-only"
            aria-live={autoplay ? "off" : "polite"}
            aria-atomic="true"
          >
            {current.title}, {currentIndex + 1} of {count}
          </span>
          <Carousel.Dots
            count={items.length}
            labels={items.map((item) => item.title)}
            jump={reducedMotion}
            class="col-start-2 hidden justify-self-center sm:flex"
          />
          <div class="col-start-3 flex items-center gap-1 justify-self-end">
            {#if !reducedMotion}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="rounded-full text-muted-foreground hover:text-foreground max-sm:size-11"
                title={userPaused
                  ? "Resume auto-advance"
                  : "Pause auto-advance"}
                aria-label={userPaused
                  ? "Resume automatic slideshow"
                  : "Pause automatic slideshow"}
                onclick={() => (userPaused = !userPaused)}
              >
                <HugeiconsIcon
                  icon={userPaused ? PlayIcon : PauseIcon}
                  size={15}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Button>
            {/if}
            <Carousel.Previous
              variant="ghost"
              size="icon"
              class="static my-0 translate-y-0 rounded-full max-sm:size-11"
              aria-label="Previous spotlight"
            />
            <Carousel.Next
              variant="outline"
              size="icon"
              class="static my-0 translate-y-0 rounded-full max-sm:size-11"
              aria-label="Next spotlight"
            />
          </div>
        </div>
      {/if}
    </div>
  </Carousel.Root>

  {#if trailerDialogPromise}
    {#await trailerDialogPromise then TrailerDialog}
      <TrailerDialog
        trailer={trailerAnime?.trailer}
        title={trailerAnime?.title ?? ""}
        cover={trailerAnime ? coverOf(trailerAnime) : undefined}
        open={trailerOpen}
        onOpenChange={(open) => (trailerOpen = open)}
      />
    {/await}
  {/if}
{/if}
