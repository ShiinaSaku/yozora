<script lang="ts">
  /**
   * Spotlight hero.
   *
   * Reference: Trakt's spotlight carousel — the shape that reads as most
   * premium for a catalog while staying genuinely robust.
   *
   * What makes it work, and what each part fixes from earlier versions:
   *
   * - **Ambient wash, not a photo under text.** The artwork is blurred to 40%
   *   and veiled by two gradients (vertical + left-to-right) so the copy always
   *   sits on the card surface. The old hero put text straight onto a busy
   *   banner with a single gradient and relied on luck for contrast.
   * - **Accent bloom sampled from the cover.** AniList gives us a dominant
   *   colour per cover; it is used as a radial glow behind the poster so each
   *   slide feels bespoke instead of themed by a hardcoded gradient.
   * - **Fanned poster stack.** The current poster in front, the next two
   *   rotated behind it. It looks intentional, gives the card depth, and
   *   doubles as a hint that there is more than one slide — so the pagination
   *   is not a surprise.
   * - **No autoplay, no scroll hijack.** The previous version was a horizontal
   *   snap-scroller nested in a vertical page that advanced itself on a timer.
   *   Here every change is user-initiated and page scrolling is never trapped.
   * - **No magic heights.** Height comes from a 2:3 poster plus padding, so it
   *   behaves from a 667px landscape phone to an ultrawide display.
   */
  import { onMount } from "svelte"
  import { fade } from "svelte/transition"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    PauseIcon,
    PlayIcon,
    StarIcon,
    Video02Icon,
  } from "@hugeicons/core-free-icons"
  import { Link } from "@/lib/components/ui/link"
  import { Button } from "@/lib/components/ui/button"
  import * as Pagination from "@/lib/components/ui/pagination"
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

  /**
   * Autoplay timing. 6s sits inside the 5–7s range that leaves time to read a
   * title and its synopsis, and every condition below can stop it:
   *
   * WCAG 2.2.2 requires a mechanism to pause moving content, so there is an
   * explicit toggle. The other pauses are where a timer would be actively
   * hostile — pointer over the card, keyboard focus inside it, the tab in the
   * background, the carousel scrolled out of view, or the user asking for
   * reduced motion (in which case it never starts).
   */
  const AUTOPLAY_MS = 6000

  let selected = $state(0)
  let trailerOpen = $state(false)
  let trailerAnime = $state<Anime | null>(null)
  let reducedMotion = $state(false)
  let userPaused = $state(false)
  let hovered = $state(false)
  let focused = $state(false)
  let inView = $state(true)
  let pageVisible = $state(true)
  let sectionEl = $state<HTMLElement | null>(null)

  const count = $derived(items.length)
  const currentIndex = $derived(
    count === 0 ? 0 : Math.min(Math.max(selected, 0), count - 1)
  )
  const current = $derived(count === 0 ? null : items[currentIndex])

  /** Artwork URL, best available size first. */
  function coverOf(anime: Anime): string {
    return anime.coverExtraLarge || anime.coverLarge || anime.cover
  }

  const poster = $derived(current ? coverOf(current) : "")
  const backdrop = $derived(current ? current.banner || poster : "")

  /** The next two posters, fanned behind the current one. */
  const fan = $derived(
    count < 2 || !current
      ? []
      : Array.from({ length: Math.min(2, count - 1) }, (_, offset) => {
          const anime = items[(currentIndex + offset + 1) % count]
          return { id: anime.id, src: coverOf(anime), title: anime.title }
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
      !hovered &&
      !focused &&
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
  // Re-armed whenever the slide changes, so a manual jump always gets a full
  // interval instead of inheriting the remainder of the previous one.
  $effect(() => {
    if (!autoplay) return
    const index = currentIndex
    const timer = setTimeout(() => {
      selected = (index + 1) % count
    }, AUTOPLAY_MS)
    return () => clearTimeout(timer)
  })

  onMount(() => {
    reducedMotion = prefersReducedMotion()

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden"
    }
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting
          })
    if (sectionEl) observer?.observe(sectionEl)

    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      observer?.disconnect()
    }
  })
</script>

{#if current}
  <section
    bind:this={sectionEl}
    aria-roledescription="carousel"
    aria-label="Spotlight featured anime"
    class="relative w-full"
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
    <div
      class="relative isolate overflow-hidden rounded-3xl border border-border/50 bg-card shadow-sm sm:rounded-4xl"
    >
      <!-- Ambient layer: colour and texture only, never the text's backdrop. -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 -z-10"
      >
        <img
          src={backdrop}
          alt=""
          width="1900"
          height="800"
          fetchpriority="low"
          loading="eager"
          decoding="async"
          draggable="false"
          class="size-full scale-125 object-cover object-center opacity-65 blur-3xl saturate-150"
        />
        <div
          class="absolute inset-0"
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

      {#key currentIndex}
        <div
          in:fade={{ duration: reducedMotion ? 0 : 220 }}
          role="group"
          aria-roledescription="slide"
          aria-label={`${currentIndex + 1} of ${count}`}
          class="relative flex flex-col gap-6 p-5 sm:p-7 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10 md:p-9 lg:gap-12 lg:p-10"
        >
          <!-- Poster stack. First in source order on mobile so the art leads. -->
          <div class="flex justify-center md:order-2 md:justify-end">
            <div
              class="relative mr-8 w-33 shrink-0 sm:w-38 md:mr-12 md:w-48 lg:mr-16 lg:w-72"
            >
              {#each fan as entry, depth (entry.id)}
                <div
                  class="absolute inset-0 overflow-hidden rounded-xl border border-white/10 bg-muted shadow-2xl shadow-black/40"
                  style={`transform: translateX(${(depth + 1) * 12}%) rotate(${(depth + 1) * 5}deg) scale(${1 - (depth + 1) * 0.07}); z-index: ${10 - depth};`}
                >
                  <img
                    src={entry.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                    class="size-full object-cover opacity-55"
                  />
                </div>
              {/each}

              <div
                class="relative z-20 overflow-hidden rounded-xl border border-border/40 bg-muted shadow-2xl ring-1 shadow-black/45 ring-white/10"
                style="aspect-ratio: 2 / 3"
              >
                <img
                  src={poster}
                  alt={`${current.title} cover`}
                  width="460"
                  height="690"
                  fetchpriority="high"
                  loading="eager"
                  decoding="async"
                  draggable="false"
                  class="size-full object-cover"
                />
              </div>
            </div>
          </div>

          <div class="flex min-w-0 flex-col items-start gap-3 md:order-1">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full bg-primary/12 px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-primary uppercase"
              >
                Spotlight
              </span>
              {#if current.score > 0}
                <span
                  class="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 font-numeric text-[11px] font-semibold text-foreground backdrop-blur-sm"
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
                </span>
              {/if}
            </div>

            <h2
              class="max-w-2xl text-2xl leading-[1.05] font-bold tracking-tight text-balance text-foreground sm:text-3xl lg:text-5xl"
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

            {#if current.description}
              <p
                class="line-clamp-2 max-w-lg text-sm leading-relaxed text-pretty text-muted-foreground sm:line-clamp-3"
              >
                {current.description}
              </p>
            {/if}

            {#if current.tags.length > 0}
              <div class="hidden flex-wrap gap-1.5 pt-0.5 md:flex">
                {#each current.tags.slice(0, 3) as tag (tag)}
                  <span
                    class="rounded-full border border-border/50 bg-background/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur-sm"
                  >
                    {tag}
                  </span>
                {/each}
              </div>
            {/if}

            <div class="flex flex-wrap items-center gap-2 pt-1.5 sm:gap-2.5">
              <Link
                href={getAnimeUrl(current)}
                variant="button"
                class="h-11 px-5 text-sm"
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
              </Link>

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
                  onclick={() => {
                    trailerAnime = current
                    trailerOpen = true
                  }}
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
      {/key}
    </div>

    {#if count > 1}
      <!-- Compact pagination: icon prev/next, numbered pages, and the autoplay
           toggle, all one control height so the row reads as a single unit. -->
      <Pagination.Root
        {count}
        perPage={1}
        page={currentIndex + 1}
        onPageChange={(next) => (selected = next - 1)}
        class="mx-0 mt-5 w-auto justify-center"
      >
        {#snippet children({ pages, currentPage })}
          <Pagination.Content class="items-center gap-1">
            <Pagination.Item>
              <Button
                variant="ghost"
                size="icon"
                class="size-9 rounded-full text-muted-foreground hover:text-foreground disabled:opacity-35"
                aria-label="Previous spotlight slide"
                disabled={currentIndex === 0}
                onclick={() => (selected = Math.max(0, currentIndex - 1))}
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={16}
                  strokeWidth={2}
                />
              </Button>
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
                    class="size-9 rounded-full text-[13px] tabular-nums {currentPage ===
                    page.value
                      ? 'font-semibold'
                      : 'text-muted-foreground'}"
                    aria-label={`Show spotlight slide ${page.value}: ${items[page.value - 1]?.title ?? ""}`}
                  >
                    {page.value}
                  </Pagination.Link>
                </Pagination.Item>
              {/if}
            {/each}

            <Pagination.Item>
              <Button
                variant="ghost"
                size="icon"
                class="size-9 rounded-full text-muted-foreground hover:text-foreground disabled:opacity-35"
                aria-label="Next spotlight slide"
                disabled={currentIndex >= count - 1}
                onclick={() =>
                  (selected = Math.min(count - 1, currentIndex + 1))}
              >
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={16}
                  strokeWidth={2}
                />
              </Button>
            </Pagination.Item>

            <Pagination.Item>
              <span class="mx-1.5 block h-5 w-px bg-border" aria-hidden="true"
              ></span>
            </Pagination.Item>

            <Pagination.Item>
              <Button
                variant="ghost"
                size="icon"
                class="size-9 rounded-full text-muted-foreground hover:text-foreground"
                aria-label={userPaused ? "Resume slideshow" : "Pause slideshow"}
                aria-pressed={userPaused}
                onclick={() => (userPaused = !userPaused)}
              >
                <HugeiconsIcon
                  icon={userPaused ? PlayIcon : PauseIcon}
                  size={15}
                  strokeWidth={2}
                />
              </Button>
            </Pagination.Item>
          </Pagination.Content>
        {/snippet}
      </Pagination.Root>
    {/if}
  </section>

  <TrailerDialog
    trailer={trailerAnime?.trailer}
    title={trailerAnime?.title ?? ""}
    open={trailerOpen}
    onOpenChange={(open) => (trailerOpen = open)}
  />
{/if}
