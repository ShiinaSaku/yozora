<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowUpRight01Icon,
    Calendar03Icon,
    CheckmarkCircle02Icon,
    Clock01Icon,
    Film02Icon,
    Layers01Icon,
    PinIcon,
    Search01Icon,
    Share02Icon,
    SquareLock02Icon,
    StarIcon,
    Tick02Icon,
  } from "@hugeicons/core-free-icons"
  import { toast } from "svelte-sonner"
  import Image from "@/components/ui/image.svelte"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import MarkdownRenderer from "@/components/ui/markdown-renderer.svelte"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import {
    Avatar,
    AvatarFallback,
    AvatarImage,
  } from "@/lib/components/ui/avatar"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { Card } from "@/lib/components/ui/card"
  import { Input } from "@/lib/components/ui/input"
  import { Link } from "@/lib/components/ui/link"
  import * as Pagination from "@/lib/components/ui/pagination"
  import { Skeleton } from "@/lib/components/ui/skeleton"
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "@/lib/components/ui/tabs"
  import { authStore } from "@/lib/clerk-client"
  import {
    fetchBatchAnime,
    fetchPublicProfile,
    SHELF_PAGE_SIZE,
    type PublicProfileData,
    type ShelfEntry,
  } from "@/lib/api"
  import type { Anime } from "@/lib/types/anime"
  import { getAnimeUrl } from "@/lib/utils/slug"

  /** Formats a profile creation date deterministically (UTC, fixed locale). */
  function formatJoinDate(value: Date | string | undefined) {
    if (!value) return null
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) return null
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    })
  }

  let {
    handle,
    initialData,
    bioHtml,
  }: {
    handle: string
    initialData: PublicProfileData
    bioHtml: string
  } = $props()

  const signedIn = $derived(Boolean($authStore.userId))

  let pageData = $state<PublicProfileData>(untrack(() => initialData))
  let saveChanged = $state(0)

  // `Tabs.value` is bindable in the wrapper; a literal locked the panel to
  // the first shelf and made every other one unreachable.
  let activeShelf = $state("all")
  let shelfPage = $state(1)
  let selectedAnime = $state<Anime | null>(null)
  let saveOpen = $state(false)
  let searchFilter = $state("")
  let sortBy = $state<"recent" | "score" | "title">("recent")
  let copied = $state(false)
  let pinnedAnime = $state<Anime[] | null>(null)

  const profile = $derived(pageData.profile)
  const stats = $derived(pageData.stats)
  const entries = $derived(pageData.entries)
  const animeMap = $derived(
    new Map(pageData.anime.map((anime: Anime) => [anime.id, anime]))
  )

  // The page always renders with server data (`initialData` is required), so
  // there is no mount-time refetch to do: it only duplicated the request and
  // flashed a stale view over content that was already correct. `saveChanged`
  // is the sole refresh trigger — a library edit from this island.
  $effect(() => {
    if (saveChanged === 0 || !signedIn) return
    fetchPublicProfile(handle)
      .then((result) => {
        pageData = result
      })
      .catch(() => {})
  })

  const pinnedIds = $derived(profile.pinnedAnimeIds ?? [])

  $effect(() => {
    const ids = pinnedIds
    if (ids.length === 0) {
      pinnedAnime = null
      return
    }

    const controller = new AbortController()
    fetchBatchAnime(ids, controller.signal)
      .then((items) => {
        const order = new Map(ids.map((id, index) => [id, index]))
        pinnedAnime = [...items].sort(
          (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
        )
      })
      .catch(() => {
        pinnedAnime = []
      })

    return () => controller.abort()
  })

  const joined = $derived(formatJoinDate(profile.createdAt))

  const trackerLinks = $derived(
    [
      profile.anilistUsername
        ? {
            href: `https://anilist.co/user/${profile.anilistUsername}`,
            name: "anilist" as const,
            label: "AniList",
            title: `AniList: ${profile.anilistUsername}`,
          }
        : null,
      profile.malUsername
        ? {
            href: `https://myanimelist.net/profile/${profile.malUsername}`,
            name: "myAnimeList" as const,
            label: "MAL",
            title: `MyAnimeList: ${profile.malUsername}`,
          }
        : null,
    ].filter((link): link is NonNullable<typeof link> => link !== null)
  )

  const totals = $derived.by(() => {
    const total = Number(stats?.totalEntries ?? entries.length)
    const completed = Number(
      stats?.completedCount ??
        entries.filter((entry) => entry.status === "completed").length
    )
    const watching = Number(
      stats?.watchingCount ??
        entries.filter(
          (entry) =>
            entry.status === "watching" || entry.status === "rewatching"
        ).length
    )
    const planning = entries.filter(
      (entry) => entry.status === "planning"
    ).length
    const episodes =
      Number(stats?.totalEpisodes) ||
      entries.reduce((sum, entry) => sum + (entry.progress || 0), 0)

    return {
      total,
      completed,
      watching,
      planning,
      episodes,
      completedPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
    }
  })

  const statCards = $derived([
    {
      label: "Episodes Watched",
      value: totals.episodes.toLocaleString("en-US"),
      icon: Film02Icon,
      iconClass: "bg-primary/10 text-primary",
    },
    {
      label: "Days Watched",
      value: String(stats?.daysWatched || 0),
      icon: Clock01Icon,
      iconClass: "bg-emerald-500/10 text-emerald-500",
    },
    {
      label: "Mean Score",
      value: stats?.meanScore ? stats.meanScore.toFixed(1) : "—",
      icon: StarIcon,
      iconClass: "bg-amber-500/10 text-amber-500",
    },
    {
      label: "Completed",
      value: totals.completed.toLocaleString("en-US"),
      icon: CheckmarkCircle02Icon,
      iconClass: "bg-indigo-500/10 text-indigo-500",
    },
  ])

  const filteredAndSortedEntries = $derived.by(() => {
    let list = [...entries]

    const query = searchFilter.trim().toLowerCase()
    if (query) {
      list = list.filter((entry) => {
        const anime = animeMap.get(entry.anilistId)
        if (!anime) return false
        return (
          anime.title.toLowerCase().includes(query) ||
          (anime.subtitle && anime.subtitle.toLowerCase().includes(query))
        )
      })
    }

    if (sortBy === "score") {
      list.sort((a, b) => (b.score || 0) - (a.score || 0))
    } else if (sortBy === "title") {
      list.sort((a, b) => {
        const titleA = animeMap.get(a.anilistId)?.title || ""
        const titleB = animeMap.get(b.anilistId)?.title || ""
        return titleA.localeCompare(titleB)
      })
    }

    return list
  })

  const shelves = $derived.by(() => {
    const byStatus = (statuses: string[]) =>
      filteredAndSortedEntries.filter((entry) =>
        statuses.includes(entry.status)
      )

    return [
      {
        value: "all",
        items: filteredAndSortedEntries,
        empty: "No anime found in library.",
      },
      {
        value: "watching",
        items: byStatus(["watching", "rewatching"]),
        empty: "No anime currently being watched.",
      },
      {
        value: "completed",
        items: byStatus(["completed"]),
        empty: "No completed anime recorded yet.",
      },
      {
        value: "planning",
        items: byStatus(["planning"]),
        empty: "No anime planned to watch.",
      },
      {
        value: "paused",
        items: byStatus(["paused"]),
        empty: "No paused anime.",
      },
      {
        value: "dropped",
        items: byStatus(["dropped"]),
        empty: "No dropped anime.",
      },
    ]
  })

  async function copyProfileLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      copied = true
      setTimeout(() => (copied = false), 2000)
      toast.success("Profile link copied")
    } catch {
      toast.error("Couldn't copy the profile link")
    }
  }

  function openSave(anime: Anime) {
    selectedAnime = anime
    saveOpen = true
  }

  function shelfLabel(value: string, count: number) {
    if (value === "all") return `All (${count})`
    if (value === "planning") return `Plan to Watch (${count})`
    return `${value[0].toUpperCase()}${value.slice(1)} (${count})`
  }
</script>

{#snippet profileHeader()}
  <div
    class="relative overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm"
  >
    <div class="relative h-44 w-full overflow-hidden bg-muted sm:h-60 md:h-72">
      {#if profile.bannerUrl}
        <Image
          src={profile.bannerUrl}
          alt={`${profile.displayName}'s banner`}
          fill
          priority
          sizes="100vw"
          class="object-cover object-center"
        />
      {:else}
        <div
          class="size-full bg-linear-to-br from-primary/30 via-accent/50 to-secondary"
        ></div>
      {/if}
      <div class="bg-grid absolute inset-0 opacity-5" aria-hidden="true"></div>
      <div
        class="absolute inset-0 bg-linear-to-t from-card via-card/30 to-transparent"
      ></div>
    </div>

    <div
      class="relative z-10 -mt-12 flex flex-col gap-4 px-5 pb-6 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-7"
    >
      <div
        class="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-end sm:gap-5"
      >
        <Avatar
          class="size-20 rounded-2xl ring-4 ring-card after:rounded-2xl sm:size-24"
        >
          <AvatarImage
            class="rounded-2xl"
            src={profile.avatarUrl ?? undefined}
            alt={profile.displayName}
          />
          <AvatarFallback class="rounded-2xl text-xl">
            {profile.displayName.slice(0, 2).toUpperCase() || "U"}
          </AvatarFallback>
        </Avatar>

        <div class="flex min-w-0 flex-col pb-1">
          <h1
            class="text-2xl leading-snug font-bold tracking-tight text-foreground sm:text-3xl md:text-4xl"
          >
            {profile.displayName}
          </h1>
          <div
            class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
          >
            <span class="font-mono text-xs font-semibold text-primary">
              @{profile.handle}
            </span>
            {#if joined}
              <span aria-hidden="true" class="hidden sm:inline">·</span>
              <span class="flex items-center gap-1.5 text-xs">
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  size={14}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Joined {joined}
              </span>
            {/if}
          </div>

          {#if profile.favoriteGenres && profile.favoriteGenres.length > 0}
            <div class="mt-3 flex flex-wrap items-center gap-1.5">
              {#each profile.favoriteGenres as genre (genre)}
                <span
                  class="rounded-full border border-border/60 bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                >
                  #{genre}
                </span>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        {#each trackerLinks as tracker (tracker.label)}
          <a
            href={tracker.href}
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-1.5 rounded-xl border border-border/50 bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground transition-all hover:bg-muted active:scale-95"
            title={tracker.title}
          >
            <BrandIcon name={tracker.name} class="size-3.5 shrink-0" />
            <span>{tracker.label}</span>
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              size={12}
              strokeWidth={2}
              class="opacity-60"
              aria-hidden="true"
            />
          </a>
        {/each}

        <Button variant="outline" size="sm" onclick={copyProfileLink}>
          {#if copied}
            <HugeiconsIcon
              icon={Tick02Icon}
              size={14}
              strokeWidth={2}
              class="text-emerald-500"
              aria-hidden="true"
            />
            <span>Link Copied</span>
          {:else}
            <HugeiconsIcon
              icon={Share02Icon}
              size={14}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Share</span>
          {/if}
        </Button>
      </div>
    </div>
  </div>
{/snippet}

{#snippet statsGrid()}
  <div class="flex flex-col gap-4">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {#each statCards as card (card.label)}
        <Card variant="stat" size="stat">
          <div
            class={`mb-1 flex size-8 items-center justify-center rounded-xl ${card.iconClass}`}
          >
            <HugeiconsIcon
              icon={card.icon}
              size={16}
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>
          <p
            class="font-numeric text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {card.value}
          </p>
          <p
            class="text-xs font-bold tracking-wider text-muted-foreground uppercase"
          >
            {card.label}
          </p>
        </Card>
      {/each}
    </div>

    <div
      class="flex flex-col gap-3 rounded-2xl border border-border/50 bg-card p-4 shadow-xs sm:p-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2">
          <span class="font-bold text-foreground">Completion Rate</span>
          <Badge variant="tag">{totals.completedPercent}%</Badge>
        </div>
        <div
          class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"
        >
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-emerald-500"></span>
            {totals.watching} Watching
          </span>
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-indigo-500"></span>
            {totals.completed} Done
          </span>
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-muted-foreground/40"></span>
            {totals.planning} Plan
          </span>
        </div>
      </div>

      <div
        class="relative flex h-2.5 w-full overflow-hidden rounded-full bg-muted/60"
      >
        {#if totals.total > 0}
          <div
            style={`width: ${(totals.watching / totals.total) * 100}%`}
            class="h-full bg-emerald-500 transition-all duration-500"
            title={`${totals.watching} Watching`}
          ></div>
          <div
            style={`width: ${(totals.completed / totals.total) * 100}%`}
            class="h-full bg-indigo-500 transition-all duration-500"
            title={`${totals.completed} Completed`}
          ></div>
          <div
            style={`width: ${(totals.planning / totals.total) * 100}%`}
            class="h-full bg-muted-foreground/30 transition-all duration-500"
            title={`${totals.planning} Planning`}
          ></div>
        {/if}
      </div>
    </div>
  </div>
{/snippet}

{#snippet pinnedShowcase()}
  <section
    aria-labelledby="pinned-showcase-heading"
    class="flex flex-col gap-4"
  >
    <div class="flex items-center gap-2.5">
      <div
        class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
      >
        <HugeiconsIcon
          icon={PinIcon}
          size={16}
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h2
          id="pinned-showcase-heading"
          class="text-xl font-bold tracking-tight text-foreground"
        >
          Pinned Anime
        </h2>
        <span class="text-xs font-medium text-muted-foreground">
          Hand-picked recommendations
        </span>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#if !pinnedAnime}
        {#each pinnedIds as id (id)}
          <div
            class="overflow-hidden rounded-2xl border border-border/50 bg-card"
          >
            <Skeleton class="h-28 w-full rounded-none" />
            <div class="-mt-8 flex gap-3 p-4">
              <Skeleton class="size-16 shrink-0 rounded-xl" />
              <div class="flex flex-1 flex-col gap-2 pt-8">
                <Skeleton class="h-4 w-3/4" />
                <Skeleton class="h-3 w-1/2" />
              </div>
            </div>
          </div>
        {/each}
      {:else}
        {#each pinnedAnime as anime, index (anime.id)}
          <Link
            href={getAnimeUrl(anime)}
            variant="card"
            class="group relative flex flex-col active:scale-95"
          >
            <div class="relative h-24 overflow-hidden bg-muted sm:h-28">
              {#if anime.banner}
                <Image
                  src={anime.banner}
                  alt=""
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, 400px"
                  variant="zoom"
                />
              {:else}
                <div
                  class="size-full bg-linear-to-r from-primary/20 via-accent/15 to-secondary/25"
                ></div>
              {/if}
              <div
                class="absolute inset-0 bg-linear-to-t from-card via-card/30 to-transparent"
              ></div>
              <span
                class="absolute top-2 left-2 flex size-6 items-center justify-center rounded-lg border border-border/50 bg-background/85 font-mono text-xs font-bold text-foreground backdrop-blur-xs"
              >
                {index + 1}
              </span>
              {#if anime.score > 0}
                <span
                  class="absolute top-2 right-2 flex items-center gap-1 rounded-full border border-border/50 bg-background/85 px-2 py-0.5 font-mono text-xs font-bold text-amber-500 backdrop-blur-xs"
                >
                  <HugeiconsIcon
                    icon={StarIcon}
                    size={10}
                    strokeWidth={2}
                    class="fill-amber-500 text-amber-500"
                    aria-hidden="true"
                  />
                  {anime.score.toFixed(1)}
                </span>
              {/if}
            </div>

            <div class="relative z-10 -mt-9 flex gap-3 p-3.5">
              <div
                class="relative size-18 shrink-0 overflow-hidden rounded-xl border-2 border-card bg-muted shadow-md"
              >
                <Image
                  src={anime.coverMedium || anime.cover}
                  alt={anime.title}
                  fill
                  unoptimized
                  sizes="72px"
                  class="object-cover"
                />
              </div>
              <div class="flex min-w-0 flex-col justify-end pb-0.5">
                <span
                  class="line-clamp-2 text-sm leading-snug font-bold text-foreground transition-colors group-hover:text-primary"
                >
                  {anime.title}
                </span>
                <span class="mt-1 text-xs font-medium text-muted-foreground">
                  {[
                    anime.year,
                    anime.format,
                    anime.episodes ? `${anime.episodes} eps` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            </div>
          </Link>
        {/each}
      {/if}
    </div>
  </section>
{/snippet}

{#snippet animeShelf(items: ShelfEntry[], emptyMessage: string)}
  {@const renderable = items.filter((entry) => animeMap.has(entry.anilistId))}
  {@const totalPages = Math.max(
    1,
    Math.ceil(renderable.length / SHELF_PAGE_SIZE)
  )}
  {@const clampedPage = Math.min(shelfPage, totalPages)}
  {@const pageItems = renderable.slice(
    (clampedPage - 1) * SHELF_PAGE_SIZE,
    clampedPage * SHELF_PAGE_SIZE
  )}
  {#if renderable.length === 0}
    <div
      class="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-card/40 py-16 text-center"
    >
      <div
        class="flex size-12 items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground"
      >
        <HugeiconsIcon
          icon={Layers01Icon}
          size={20}
          strokeWidth={2}
          class="opacity-60"
          aria-hidden="true"
        />
      </div>
      <p class="text-sm font-medium text-muted-foreground">
        {emptyMessage || "No items found"}
      </p>
    </div>
  {:else}
    <div class="flex flex-col gap-6">
      <div
        class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
      >
        {#each pageItems as entry (entry.id)}
          {@const anime = animeMap.get(entry.anilistId)}
          {#if anime}
            <AnimeCard
              {anime}
              showProgress
              progress={entry.progress}
              totalEpisodes={entry.totalEpisodes ?? undefined}
              onSaveClick={openSave}
            />
          {/if}
        {/each}
      </div>

      {#if totalPages > 1}
        <Pagination.Root
          count={renderable.length}
          perPage={SHELF_PAGE_SIZE}
          page={clampedPage}
          onPageChange={(next) => (shelfPage = next)}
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
      {/if}
    </div>
  {/if}
{/snippet}

{#if profile.isPublic === false}
  <div
    class="container mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6"
  >
    <div
      class="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground"
    >
      <HugeiconsIcon
        icon={SquareLock02Icon}
        size={32}
        strokeWidth={2}
        aria-hidden="true"
      />
    </div>
    <div class="flex flex-col gap-1.5">
      <h2 class="text-2xl font-black tracking-tight text-foreground">
        This Profile is Private
      </h2>
      <p class="max-w-md text-sm text-muted-foreground">
        @{profile.handle} has chosen to keep their anime library and stats private.
      </p>
    </div>
  </div>
{:else}
  <div
    class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6"
  >
    {@render profileHeader()}
    {@render statsGrid()}

    {#if bioHtml}
      <Card variant="large" size="xl">
        <h3
          class="mb-4 text-sm font-bold tracking-wider text-muted-foreground uppercase"
        >
          About
        </h3>
        <MarkdownRenderer html={bioHtml} />
      </Card>
    {/if}

    {#if pinnedIds.length > 0}
      {@render pinnedShowcase()}
    {/if}

    <div class="flex flex-col gap-6 pt-2">
      <div class="flex flex-col gap-2">
        <h2 class="text-xl font-bold tracking-tight">Anime library</h2>
        <p class="text-sm text-muted-foreground">
          Browse and search @{profile.handle}&apos;s public anime list.
        </p>
      </div>
      <div
        class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <div class="relative w-full sm:w-72">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={2}
            class="pointer-events-none absolute top-2.5 left-3 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            bind:value={searchFilter}
            oninput={() => (shelfPage = 1)}
            placeholder="Search in this library..."
            aria-label="Search in this library"
            class="pl-9"
          />
        </div>

        <div class="flex items-center gap-1.5">
          <span class="mr-1 text-xs font-medium text-muted-foreground">
            Sort:
          </span>
          <Button
            variant={sortBy === "recent" ? "secondary" : "ghost"}
            size="xs"
            onclick={() => {
              sortBy = "recent"
              shelfPage = 1
            }}
          >
            Recent
          </Button>
          <Button
            variant={sortBy === "score" ? "secondary" : "ghost"}
            size="xs"
            onclick={() => {
              sortBy = "score"
              shelfPage = 1
            }}
          >
            Score
          </Button>
          <Button
            variant={sortBy === "title" ? "secondary" : "ghost"}
            size="xs"
            onclick={() => {
              sortBy = "title"
              shelfPage = 1
            }}
          >
            A–Z
          </Button>
        </div>
      </div>

      <Tabs
        bind:value={activeShelf}
        onValueChange={() => (shelfPage = 1)}
        class="w-full"
      >
        <div class="no-scrollbar w-full overflow-x-auto">
          <TabsList>
            {#each shelves as shelf (shelf.value)}
              <TabsTrigger value={shelf.value}>
                {shelfLabel(shelf.value, shelf.items.length)}
              </TabsTrigger>
            {/each}
          </TabsList>
        </div>

        {#each shelves as shelf (shelf.value)}
          <TabsContent value={shelf.value}>
            <div class="pt-6">
              {@render animeShelf(shelf.items, shelf.empty)}
            </div>
          </TabsContent>
        {/each}
      </Tabs>
    </div>

    {#if pageData.collections.length > 0}
      <div class="flex flex-col gap-3">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-foreground">
            Collections
          </h2>
          <p class="text-xs text-muted-foreground">
            Curated shelves from @{profile.handle}
          </p>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {#each pageData.collections as collection (collection.id)}
            {@const covers = collection.anilistIds
              .map((id) => animeMap.get(id))
              .filter((item): item is Anime => Boolean(item))
              .slice(0, 4)}
            <div
              class="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-4"
            >
              <div class="flex shrink-0 -space-x-2">
                {#each covers as cover (cover.id)}
                  <a href={getAnimeUrl(cover)} class="block">
                    <img
                      src={cover.coverMedium ?? cover.cover}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      class="size-10 rounded-lg border border-border object-cover"
                    />
                  </a>
                {/each}
                {#if covers.length === 0}
                  <div
                    class="flex size-10 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground"
                  >
                    <HugeiconsIcon
                      icon={Layers01Icon}
                      size={14}
                      strokeWidth={2}
                    />
                  </div>
                {/if}
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold text-foreground">
                  {collection.name}
                </p>
                <p class="text-xs text-muted-foreground">
                  {collection.anilistIds.length} anime
                </p>
                {#if collection.description}
                  <p
                    class="mt-1 line-clamp-2 text-[11px] text-muted-foreground"
                  >
                    {collection.description}
                  </p>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <SaveDialog
      anime={selectedAnime}
      open={saveOpen}
      onOpenChange={(open) => (saveOpen = open)}
      onChanged={() => (saveChanged += 1)}
    />
  </div>
{/if}
