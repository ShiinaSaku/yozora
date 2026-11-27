<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    PauseIcon,
    PlayIcon,
    StarIcon,
    Video02Icon,
  } from "@hugeicons/core-free-icons"
  import { Link } from "@/lib/components/ui/link"
  import { Button } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"
  import { prefersReducedMotion } from "@/lib/motion"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import TrailerDialog from "./trailer-dialog.svelte"
  import type { Anime } from "@/lib/types/anime"

  let {
    items,
    onSaveClick,
  }: {
    items: Anime[]
    onSaveClick?: (anime: Anime) => void
  } = $props()

  const AUTOPLAY_DELAY = 6000

  let viewport = $state<HTMLDivElement | null>(null)
  let slideEls = $state<HTMLElement[]>([])
  let selected = $state(0)
  let playing = $state(false)
  let hovered = $state(false)
  let focused = $state(false)
  let visible = $state(true)
  let scrolling = $state(false)
  let trailerOpen = $state(false)
  let selectedTrailerAnime = $state<Anime | null>(null)

  let scrollTimer: ReturnType<typeof setTimeout> | null = null

  const running = $derived(
    playing && !hovered && !focused && visible && !trailerOpen
  )

  function updateSelected() {
    const node = viewport
    if (!node) return
    const bounds = node.getBoundingClientRect()
    const center = bounds.left + bounds.width / 2
    let nearest = 0
    let nearestDistance = Number.POSITIVE_INFINITY

    slideEls.forEach((slide, index) => {
      if (!slide) return
      const rect = slide.getBoundingClientRect()
      const distance = Math.abs(rect.left + rect.width / 2 - center)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearest = index
      }
    })

    selected = nearest
  }

  function scrollToSlide(index: number, jump = false) {
    const node = viewport
    if (!node) return
    const count = items.length
    if (count === 0) return
    const target = ((index % count) + count) % count
    const slide = slideEls[target]
    if (!slide) return

    const left = slide.offsetLeft - (node.clientWidth - slide.clientWidth) / 2
    node.scrollTo({
      left,
      behavior: jump || prefersReducedMotion() ? "auto" : "smooth",
    })
    selected = target
  }

  function handleScroll() {
    scrolling = true
    if (scrollTimer) clearTimeout(scrollTimer)
    scrollTimer = setTimeout(() => {
      scrolling = false
      updateSelected()
    }, 120)
  }

  function openTrailer(anime: Anime) {
    selectedTrailerAnime = anime
    trailerOpen = true
  }

  onMount(() => {
    playing = !prefersReducedMotion()

    const node = viewport
    if (!node) return

    const onVisibility = () => {
      visible = document.visibilityState !== "hidden"
    }
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
          })
    observer?.observe(node)

    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      observer?.disconnect()
      if (scrollTimer) clearTimeout(scrollTimer)
    }
  })

  $effect(() => {
    const index = selected
    if (!running || items.length < 2) return
    const timer = setTimeout(() => {
      scrollToSlide(index + 1)
    }, AUTOPLAY_DELAY)
    return () => clearTimeout(timer)
  })
</script>

{#snippet artwork(anime: Anime, isActive: boolean, index: number)}
  {@const cover = anime.coverExtraLarge || anime.coverLarge || anime.cover}
  {@const isFirst = index === 0}
  <div
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 z-0 overflow-hidden"
  >
    {#if anime.banner}
      <picture>
        <source media="(min-width: 640px)" srcset={anime.banner} />
        <img
          src={cover}
          alt={anime.title}
          decoding={isFirst ? "sync" : "async"}
          draggable="false"
          fetchpriority={isFirst ? "high" : "low"}
          loading={index < 2 ? "eager" : "lazy"}
          class={cn(
            "absolute inset-0 size-full transform-gpu object-cover object-center transition-transform duration-700 ease-out select-none",
            isActive ? "scale-100" : "scale-105"
          )}
        />
      </picture>
    {:else}
      <img
        src={cover}
        alt={anime.title}
        decoding={isFirst ? "sync" : "async"}
        draggable="false"
        fetchpriority={isFirst ? "high" : "low"}
        loading={index < 2 ? "eager" : "lazy"}
        class={cn(
          "absolute inset-0 size-full scale-110 transform-gpu object-cover object-center opacity-40 blur-2xl transition-transform duration-700 ease-out select-none",
          isActive ? "scale-110" : "scale-120"
        )}
      />
      <div
        class="absolute inset-y-0 right-0 hidden w-1/2 items-center justify-center p-8 sm:flex"
      >
        <img
          src={cover}
          alt={anime.title}
          decoding="async"
          draggable="false"
          loading={index < 2 ? "eager" : "lazy"}
          class="max-h-5/6 rounded-2xl object-cover shadow-2xl"
        />
      </div>
    {/if}

    <div class="spotlight-artwork absolute inset-0"></div>

    <div
      class={cn(
        "absolute inset-0 bg-background/50 transition-opacity duration-300",
        isActive ? "opacity-0" : "opacity-100"
      )}
    ></div>
  </div>
{/snippet}

{#snippet slideCard(anime: Anime, index: number)}
  {@const isActive = selected === index}
  <div class="relative size-full" inert={isActive ? undefined : true}>
    {@render artwork(anime, isActive, index)}

    {#if anime.score > 0}
      <div
        class="pointer-events-none absolute top-4 right-4 z-10 sm:top-6 sm:right-6 lg:top-8 lg:right-8"
      >
        <span
          class={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/90 px-3 py-1.5 font-numeric text-xs font-bold text-foreground shadow-sm backdrop-blur-md transition-opacity duration-300",
            isActive ? "opacity-100" : "opacity-0"
          )}
          aria-label={`Rating: ${anime.score.toFixed(1)} out of 10`}
        >
          <HugeiconsIcon
            icon={StarIcon}
            size={13}
            strokeWidth={2}
            class="fill-amber-500 text-amber-500"
            aria-hidden="true"
          />
          {anime.score.toFixed(1)}
        </span>
      </div>
    {/if}

    <div
      class={cn(
        "absolute inset-x-0 bottom-0 z-10 flex max-w-2xl flex-col items-start gap-3 p-5 sm:gap-4 sm:p-8 lg:p-12",
        "transition-opacity duration-300 ease-out",
        isActive ? "opacity-100 duration-500" : "pointer-events-none opacity-0"
      )}
    >
      <div
        class="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground"
      >
        <span class="rounded-full bg-primary/10 px-2.5 py-1 text-primary">
          Spotlight
        </span>
        {#if anime.year}<span>{anime.year}</span>{/if}
        {#if anime.episodes}
          <span aria-hidden="true">·</span>
          <span>{anime.episodes} Episodes</span>
        {/if}
        {#if anime.studios && anime.studios.length > 0}
          <span aria-hidden="true">·</span>
          <span class="max-w-44 truncate">{anime.studios[0]}</span>
        {/if}
      </div>

      <h2
        class="line-clamp-2 text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
      >
        <Link href={getAnimeUrl(anime)} variant="title">
          {anime.title}
        </Link>
      </h2>

      {#if anime.description}
        <p
          class="line-clamp-2 max-w-lg text-sm leading-relaxed text-pretty text-foreground/80"
        >
          {anime.description}
        </p>
      {/if}

      {#if anime.tags.length > 0}
        <div
          class="hidden flex-wrap gap-1.5 pt-0.5 sm:flex"
          aria-label="Genre tags"
        >
          {#each anime.tags.slice(0, 3) as tag (tag)}
            <span
              class="inline-flex items-center rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur-md"
            >
              {tag}
            </span>
          {/each}
        </div>
      {/if}

      <div class="flex flex-wrap items-center gap-2 pt-1.5 sm:gap-3">
        <Link
          href={getAnimeUrl(anime)}
          aria-label={`Explore ${anime.title}`}
          variant="button"
        >
          <HugeiconsIcon
            icon={PlayIcon}
            size={14}
            strokeWidth={2}
            class="shrink-0 fill-current"
            data-icon="inline-start"
            aria-hidden="true"
          />
          <span>Explore Anime</span>
        </Link>

        {#if onSaveClick}
          <div class="interactive-press">
            <Button
              variant="hero-outline"
              size="lg"
              aria-label={`Add to Watchlist: ${anime.title}`}
              onclick={(event) => {
                event.stopPropagation()
                onSaveClick?.(anime)
              }}
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={16}
                strokeWidth={2}
                data-icon="inline-start"
                aria-hidden="true"
              />
              Add to Watchlist
            </Button>
          </div>
        {/if}

        {#if anime.trailer}
          <div class="interactive-press">
            <Button
              type="button"
              variant="hero-outline"
              size="lg"
              aria-label={`Watch trailer: ${anime.title}`}
              onclick={(event) => {
                event.stopPropagation()
                openTrailer(anime)
              }}
            >
              <HugeiconsIcon
                icon={Video02Icon}
                size={15}
                strokeWidth={2}
                data-icon="inline-start"
                aria-hidden="true"
              />
              Trailer
            </Button>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/snippet}

{#if items.length > 0}
  <section
    class="relative w-full"
    aria-roledescription="carousel"
    aria-label="Spotlight featured anime"
    onpointerenter={() => (hovered = true)}
    onpointerleave={() => (hovered = false)}
    onfocusin={() => (focused = true)}
    onfocusout={(event) => {
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        focused = false
      }
    }}
  >
    <!-- The scroll container is focusable so keyboard users can pan slides. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      bind:this={viewport}
      onscroll={handleScroll}
      tabindex="0"
      class="@container -m-1 no-scrollbar flex snap-x snap-mandatory scroll-p-1 gap-6 overflow-x-auto overflow-y-hidden overscroll-x-none p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-scrolling={scrolling ? "" : undefined}
    >
      {#each items as anime, index (anime.id)}
        <div
          bind:this={slideEls[index]}
          class="relative h-120 shrink-0 spotlight-slide-basis snap-center lg:h-135 xl:h-145"
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${items.length}`}
        >
          <div
            class="relative size-full overflow-hidden rounded-3xl border border-border/70 bg-card text-foreground shadow-sm select-none sm:rounded-4xl"
          >
            {@render slideCard(anime, index)}
          </div>
        </div>
      {/each}
    </div>

    {#if items.length > 1}
      <div class="flex items-center justify-center gap-3 pt-6">
        <div
          class="flex items-center rounded-full border border-border/40 bg-muted/60 px-4 py-2 shadow-xs backdrop-blur-md"
          role="group"
          aria-label="Spotlight featured anime slides"
        >
          {#each items as anime, index (anime.id)}
            {@const active = index === selected}
            <button
              type="button"
              class="group/dot relative flex h-6 w-[calc(1.5rem+0.25rem*var(--dot-active))] min-w-[calc(0.625rem+1.125rem*var(--dot-active))] shrink cursor-pointer items-center justify-center rounded-full outline-none [--dot-active:0] focus-visible:ring-2 focus-visible:ring-ring"
              style="--dot-active:{active ? 1 : 0}"
              aria-label={`Go to slide ${index + 1}`}
              aria-current={active ? "true" : undefined}
              onclick={() => scrollToSlide(index)}
            >
              <span
                class="relative h-1.5 w-[calc(0.375rem+0.875rem*var(--dot-active))] overflow-hidden rounded-full bg-foreground/25 transition-all duration-300"
              >
                {#if active && running}
                  <span
                    class="absolute inset-0 origin-left rounded-full bg-foreground"
                    style="animation: spotlight-dot-progress {AUTOPLAY_DELAY}ms linear forwards"
                  ></span>
                {/if}
              </span>
            </button>
          {/each}
        </div>

        <Button
          variant="outline"
          size="icon-lg"
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          onclick={() => (playing = !playing)}
        >
          <HugeiconsIcon
            icon={playing ? PauseIcon : PlayIcon}
            size={16}
            strokeWidth={2}
          />
        </Button>
      </div>
    {/if}
  </section>
{/if}

<TrailerDialog
  trailer={selectedTrailerAnime?.trailer}
  title={selectedTrailerAnime?.title ?? ""}
  open={trailerOpen}
  onOpenChange={(open) => (trailerOpen = open)}
/>
