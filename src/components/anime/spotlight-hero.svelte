<script lang="ts">
  /**
   * Spotlight hero.
   *
   * Reference: Trakt's spotlight carousel — stacked 2:3 fanned poster deck on the
   * right paired with directional slide transitions, an ambient cover wash,
   * shadcn-svelte pagination, and hover-isolated autoplay controls.
   */
  import { onMount } from "svelte"
  import type { Attachment } from "svelte/attachments"
  import { cubicOut } from "svelte/easing"
  import { fade, fly } from "svelte/transition"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    PauseIcon,
    PlayIcon,
    StarIcon,
    Video02Icon,
  } from "@hugeicons/core-free-icons"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Link } from "@/lib/components/ui/link"
  import * as Pagination from "@/lib/components/ui/pagination"
  import { Separator } from "@/lib/components/ui/separator"
  import { prefersReducedMotion } from "@/lib/motion"
  import { cn } from "@/lib/utils"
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
  let direction = $state<1 | -1>(1)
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
  let cardHovered = $state(false)
  let cardFocused = $state(false)
  let inView = $state(true)
  let pageVisible = $state(true)
  let swipeStartX: number | null = null
  let swipeStartY: number | null = null

  const count = $derived(items.length)
  const currentIndex = $derived(
    count === 0 ? 0 : Math.min(Math.max(selected, 0), count - 1)
  )
  const current = $derived(count === 0 ? null : items[currentIndex])

  /** Artwork URL, best available size first. */
  function coverOf(anime: Anime): string {
    return anime.coverExtraLarge || anime.coverLarge || anime.cover
  }

  /** Responsive srcset using AniList's pre-sized cover variants. */
  function coverSrcSetOf(anime: Anime): string | undefined {
    const entries = [
      anime.coverMedium && `${anime.coverMedium} 100w`,
      anime.coverLarge && `${anime.coverLarge} 230w`,
      anime.coverExtraLarge && `${anime.coverExtraLarge} 460w`,
    ].filter((entry): entry is string => Boolean(entry))
    return entries.length > 0 ? entries.join(", ") : undefined
  }

  /** Strip HTML markup and entities from AniList synopsis strings. */
  function cleanHtmlText(raw?: string): string {
    if (!raw) return ""
    return raw
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/p>/gi, " ")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&mdash;/gi, "—")
      .replace(/&ndash;/gi, "–")
      .replace(/\s+/g, " ")
      .trim()
  }

  const poster = $derived(current ? coverOf(current) : "")
  const posterSrcSet = $derived(current ? coverSrcSetOf(current) : undefined)
  // Small cover blurs cleanly at blur-3xl and avoids pulling a ~500 KB 1900px banner just for an ambient wash.
  const backdrop = $derived(
    current ? current.coverMedium || current.coverLarge || poster : ""
  )
  const cleanDescription = $derived(cleanHtmlText(current?.description))

  /** The next two posters, fanned behind the current one. */
  const fan = $derived(
    count < 2 || !current
      ? []
      : Array.from({ length: Math.min(2, count - 1) }, (_, offset) => {
          const index = (currentIndex + offset + 1) % count
          const anime = items[index]
          return {
            id: anime.id,
            index,
            title: anime.title,
            src: anime.coverLarge || anime.cover || anime.coverExtraLarge,
            avifSrcSet: anime.coverAvifSrcSet,
            webpSrcSet: anime.coverWebpSrcSet,
          }
        })
  )

  const accent = $derived(
    current && /^#[0-9a-f]{6}$/i.test(current.accent)
      ? current.accent
      : FALLBACK_ACCENT
  )

  const autoplay = $derived(
    count > 1 &&
      !reducedMotion &&
      !userPaused &&
      !cardHovered &&
      !cardFocused &&
      !trailerOpen &&
      inView &&
      pageVisible
  )

  const metaParts = $derived(
    [
      current?.year ? String(current.year) : null,
      current?.format
        ? (FORMAT_LABELS[current.format] ?? current.format)
        : null,
      current?.episodes ? `${current.episodes} episodes` : null,
      current?.studios?.[0] ?? null,
    ].filter((part): part is string => Boolean(part))
  )

  function stepNext() {
    if (count < 2) return
    direction = 1
    selected = (currentIndex + 1) % count
  }

  function stepPrev() {
    if (count < 2) return
    direction = -1
    selected = currentIndex === 0 ? count - 1 : currentIndex - 1
  }

  function jumpToSlide(targetIndex: number) {
    if (count < 2) return
    const clamped = Math.min(Math.max(targetIndex, 0), count - 1)
    if (clamped === currentIndex) return
    if (currentIndex === count - 1 && clamped === 0) {
      direction = 1
    } else if (currentIndex === 0 && clamped === count - 1) {
      direction = -1
    } else {
      direction = clamped > currentIndex ? 1 : -1
    }
    selected = clamped
  }

  // Re-armed whenever the slide changes, so a manual jump always gets a full
  // interval instead of inheriting the remainder of the previous one.
  $effect(() => {
    if (!autoplay) return
    const index = currentIndex
    const timer = setTimeout(() => {
      direction = 1
      selected = (index + 1) % count
    }, AUTOPLAY_MS)
    return () => clearTimeout(timer)
  })

  function onDeckPointerDown(event: PointerEvent) {
    if (count < 2) return
    swipeStartX = event.clientX
    swipeStartY = event.clientY
  }

  function onDeckPointerUp(event: PointerEvent) {
    if (swipeStartX === null || swipeStartY === null) return
    const dx = event.clientX - swipeStartX
    const dy = event.clientY - swipeStartY
    swipeStartX = null
    swipeStartY = null
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) return
    if (dx < 0) stepNext()
    else stepPrev()
  }

  const observeCard: Attachment<HTMLElement> = (node) => {
    const onPointerEnter = () => (cardHovered = true)
    const onPointerLeave = () => (cardHovered = false)
    const onFocusIn = () => (cardFocused = true)
    const onFocusOut = (event: FocusEvent) => {
      if (
        !(event.relatedTarget instanceof Node) ||
        !node.contains(event.relatedTarget)
      ) {
        cardFocused = false
      }
    }

    node.addEventListener("pointerenter", onPointerEnter)
    node.addEventListener("pointerleave", onPointerLeave)
    node.addEventListener("focusin", onFocusIn)
    node.addEventListener("focusout", onFocusOut)

    return () => {
      node.removeEventListener("pointerenter", onPointerEnter)
      node.removeEventListener("pointerleave", onPointerLeave)
      node.removeEventListener("focusin", onFocusIn)
      node.removeEventListener("focusout", onFocusOut)
    }
  }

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
      stepPrev()
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      stepNext()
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
    reducedMotion = prefersReducedMotion()

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden"
    }
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
    }
  })
</script>

{#if current}
  <section
    {@attach observeSection}
    aria-roledescription="carousel"
    aria-label="Spotlight featured anime"
    class="relative w-full"
  >
    <div
      {@attach observeCard}
      class="relative isolate overflow-hidden rounded-3xl border border-border/50 bg-card shadow-sm sm:rounded-4xl"
    >
      <!-- Ambient layer: colour and texture only, never the text's backdrop. -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 -z-10"
      >
        {#key currentIndex}
          <img
            in:fade={{ duration: reducedMotion ? 0 : 400 }}
            src={backdrop}
            alt=""
            width="1900"
            height="800"
            fetchpriority="low"
            loading="eager"
            decoding="async"
            draggable="false"
            class="absolute inset-0 size-full scale-125 object-cover object-center opacity-65 blur-3xl saturate-150"
          />
        {/key}
        <div
          class="absolute inset-0 transition-opacity duration-500"
          style={`background:
            radial-gradient(78% 96% at 88% 44%, ${accent}66, transparent 70%),
            radial-gradient(58% 76% at 4% 104%, ${accent}2e, transparent 72%)`}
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
        <!-- Fanned poster stack with horizontal slide scroll transition & touch swipe. -->
        <div
          role="presentation"
          onpointerdown={onDeckPointerDown}
          onpointerup={onDeckPointerUp}
          class="flex touch-pan-y justify-center md:order-2 md:justify-end"
        >
          <div
            class="relative mr-8 w-33 shrink-0 sm:w-38 md:mr-12 md:w-48 lg:mr-16 lg:w-72"
          >
            {#each fan as entry, depth (entry.id)}
              <!-- Decorative stacked preview cards; keyboard/touch slide controls live in pagination & swipe deck to avoid <24px occluded touch targets. -->
              <div
                aria-hidden="true"
                class="pointer-events-none absolute inset-0 block overflow-hidden rounded-xl border border-white/10 bg-muted shadow-2xl shadow-black/40 transition-transform duration-400 ease-out"
                style={`transform: translateX(${(depth + 1) * 12}%) rotate(${(depth + 1) * 5}deg) scale(${1 - (depth + 1) * 0.07}); z-index: ${10 - depth};`}
              >
                <picture class="contents">
                  {#if entry.avifSrcSet}
                    <source
                      srcset={entry.avifSrcSet}
                      sizes="(max-width: 639px) 132px, (max-width: 767px) 152px, (max-width: 1023px) 192px, 288px"
                      type="image/avif"
                    />
                  {/if}
                  {#if entry.webpSrcSet}
                    <source
                      srcset={entry.webpSrcSet}
                      sizes="(max-width: 639px) 132px, (max-width: 767px) 152px, (max-width: 1023px) 192px, 288px"
                      type="image/webp"
                    />
                  {/if}
                  <img
                    src={entry.src}
                    alt=""
                    width="230"
                    height="345"
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                    class="size-full object-cover opacity-55"
                  />
                </picture>
              </div>
            {/each}

            {#key currentIndex}
              <div
                in:fly={{
                  x: reducedMotion ? 0 : direction * 52,
                  duration: reducedMotion ? 0 : 320,
                  opacity: 0,
                  easing: cubicOut,
                }}
                class="relative z-20 overflow-hidden rounded-xl border border-border/40 bg-muted shadow-2xl ring-1 shadow-black/45 ring-white/10"
                style="aspect-ratio: 2 / 3"
              >
                <picture class="contents">
                  {#if current.coverAvifSrcSet}
                    <source
                      srcset={current.coverAvifSrcSet}
                      sizes="(max-width: 639px) 132px, (max-width: 767px) 152px, (max-width: 1023px) 192px, 288px"
                      type="image/avif"
                    />
                  {/if}
                  {#if current.coverWebpSrcSet}
                    <source
                      srcset={current.coverWebpSrcSet}
                      sizes="(max-width: 639px) 132px, (max-width: 767px) 152px, (max-width: 1023px) 192px, 288px"
                      type="image/webp"
                    />
                  {/if}
                  <img
                    src={poster}
                    srcset={posterSrcSet}
                    sizes="(max-width: 639px) 132px, (max-width: 767px) 152px, (max-width: 1023px) 192px, 288px"
                    alt={`${current.title} cover`}
                    width="460"
                    height="690"
                    fetchpriority="high"
                    loading="eager"
                    decoding="sync"
                    draggable="false"
                    class="size-full object-cover"
                  />
                </picture>
              </div>
            {/key}
          </div>
        </div>

        {#key currentIndex}
          <div
            in:fly={{
              x: reducedMotion ? 0 : direction * 18,
              duration: reducedMotion ? 0 : 260,
              opacity: 0,
              easing: cubicOut,
            }}
            class="flex min-w-0 flex-col items-start gap-3 md:order-1"
          >
            <div class="flex flex-wrap items-center gap-2">
              <Badge variant="subtle" class="tracking-[0.14em] uppercase">
                Spotlight
              </Badge>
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
              class="line-clamp-2 max-w-2xl text-2xl leading-snug font-bold tracking-tight text-balance text-foreground sm:text-3xl lg:text-5xl"
            >
              <Link href={getAnimeUrl(current)} variant="title">
                {current.title}
              </Link>
            </h2>

            {#if metaParts.length > 0}
              <p
                class="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-numeric text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
              >
                {#each metaParts as part, partIndex (partIndex)}
                  {#if partIndex > 0}
                    <span aria-hidden="true" class="text-border">·</span>
                  {/if}
                  <span class="min-w-0 truncate">{part}</span>
                {/each}
              </p>
            {/if}

            {#if cleanDescription}
              <p
                class="line-clamp-2 max-w-lg text-sm leading-relaxed text-pretty text-muted-foreground sm:line-clamp-3"
              >
                {cleanDescription}
              </p>
            {/if}

            {#if current.tags.length > 0}
              <div class="hidden flex-wrap gap-1.5 pt-0.5 md:flex">
                {#each current.tags.slice(0, 3) as tag (tag)}
                  <Badge
                    variant="outline"
                    class="border-border/50 bg-background/50 font-normal text-muted-foreground backdrop-blur-sm"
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
                class="rounded-xl px-5"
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
        {/key}
      </div>

      {#if count > 1 && !reducedMotion}
        {#key currentIndex}
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-foreground/5"
          >
            <div
              class={cn(
                "spotlight-progress h-full origin-left bg-primary/65",
                !autoplay && "spotlight-progress-paused"
              )}
              style={`animation-duration: ${AUTOPLAY_MS}ms`}
            ></div>
          </div>
        {/key}
      {/if}
    </div>

    {#if count > 1}
      <div
        class="mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
      >
        <Pagination.Root
          {count}
          perPage={1}
          page={currentIndex + 1}
          onPageChange={(next) => jumpToSlide(next - 1)}
          class="mx-0 w-auto"
        >
          {#snippet children({ pages, currentPage })}
            <Pagination.Content class="flex-wrap justify-center">
              <Pagination.Item>
                <Pagination.Previous class="rounded-full" />
              </Pagination.Item>

              {#each pages as page (page.key)}
                {#if page.type === "ellipsis"}
                  <Pagination.Item>
                    <Pagination.Ellipsis />
                  </Pagination.Item>
                {:else}
                  <Pagination.Item>
                    <Pagination.Link
                      {page}
                      isActive={currentPage === page.value}
                      class="rounded-full tabular-nums"
                      aria-label={`Show spotlight slide ${page.value}: ${items[page.value - 1]?.title ?? ""}`}
                    />
                  </Pagination.Item>
                {/if}
              {/each}

              <Pagination.Item>
                <Pagination.Next class="rounded-full" />
              </Pagination.Item>
            </Pagination.Content>
          {/snippet}
        </Pagination.Root>

        <Separator orientation="vertical" class="h-5 self-center" />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="rounded-full text-muted-foreground hover:text-foreground"
          title={userPaused ? "Resume auto-advance" : "Pause auto-advance"}
          aria-label={userPaused
            ? "Resume automatic slideshow"
            : "Pause automatic slideshow"}
          aria-pressed={!userPaused}
          onclick={() => (userPaused = !userPaused)}
        >
          <HugeiconsIcon
            icon={userPaused ? PlayIcon : PauseIcon}
            size={15}
            strokeWidth={2}
            aria-hidden="true"
          />
        </Button>
      </div>
    {/if}
  </section>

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

<style>
  @keyframes spotlight-fill {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }

  .spotlight-progress {
    animation-name: spotlight-fill;
    animation-timing-function: linear;
    animation-fill-mode: forwards;
  }

  .spotlight-progress-paused {
    animation-play-state: paused;
  }

  @media (prefers-reduced-motion: reduce) {
    .spotlight-progress {
      animation: none;
      transform: scaleX(0);
    }
  }
</style>
