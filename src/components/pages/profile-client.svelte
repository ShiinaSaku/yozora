<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowUpRight01Icon,
    Calendar03Icon,
    Layers01Icon,
    PencilEdit02Icon,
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
  import VerifiedBadge from "@/components/ui/verified-badge.svelte"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import { isVerifiedCreatorHandle } from "@/lib/verified-creators"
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
  import { authStore } from "@/lib/auth-client"
  import {
    fetchBatchAnime,
    fetchPublicProfile,
    SHELF_PAGE_SIZE,
    type PublicProfileData,
    type ShelfEntry,
  } from "@/lib/api"
  import { compareLibraries, computeTasteBreakdown } from "@/lib/taste"
  import type { Anime } from "@/lib/types/anime"
  import { formatJoinDate, getAvatarInitials } from "@/lib/utils/display"
  import { getAnimeUrl } from "@/lib/utils/slug"

  let {
    handle,
    initialData,
    initialCompareHandle = "",
    initialCompareData = null,
    bioHtml,
  }: {
    handle: string
    initialData: PublicProfileData
    initialCompareHandle?: string
    initialCompareData?: PublicProfileData | null
    bioHtml: string
  } = $props()

  const profileAction = "min-h-11 rounded-xl px-3 text-sm sm:min-h-9"

  const signedIn = $derived(Boolean($authStore.userId))

  let pageData = $state<PublicProfileData>(untrack(() => initialData))
  const isOwnProfile = $derived(
    Boolean($authStore.userId && $authStore.userId === pageData.profile.userId)
  )
  let saveChanged = $state(0)
  let compareInput = $state(untrack(() => initialCompareHandle))
  let compareData = $state<PublicProfileData | null>(
    untrack(() => initialCompareData)
  )
  let comparing = $state(false)
  let compareError = $state("")
  let compareCopied = $state(false)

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
  let brokenCollectionCovers = $state<Record<number, boolean>>({})

  const profile = $derived(pageData.profile)
  const stats = $derived(pageData.stats)
  const entries = $derived(pageData.entries)
  const animeMap = $derived(
    new Map(pageData.anime.map((anime: Anime) => [anime.id, anime]))
  )
  const taste = $derived(computeTasteBreakdown(entries, animeMap))

  const comparison = $derived.by(() => {
    if (!compareData) return null
    const mergedMap = new Map(
      [...pageData.anime, ...compareData.anime].map((anime: Anime) => [
        anime.id,
        anime,
      ])
    )
    return compareLibraries(entries, compareData.entries, mergedMap)
  })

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
            href: `https://anilist.co/user/${encodeURIComponent(profile.anilistUsername)}`,
            name: "anilist" as const,
            label: "AniList",
            title: `AniList: ${profile.anilistUsername}`,
          }
        : null,
      profile.malUsername
        ? {
            href: `https://myanimelist.net/profile/${encodeURIComponent(profile.malUsername)}`,
            name: "myAnimeList" as const,
            label: "MAL",
            title: `MyAnimeList: ${profile.malUsername}`,
          }
        : null,
    ].filter((link): link is NonNullable<typeof link> => link !== null)
  )

  const watchSummary = $derived([
    {
      label: "Episodes watched",
      value: (
        stats?.totalEpisodes ??
        entries.reduce((sum, entry) => sum + entry.progress, 0)
      ).toLocaleString("en-US"),
    },
    {
      label: "Estimated watch time",
      value:
        stats?.daysWatched != null && Number.isFinite(stats.daysWatched)
          ? `${stats.daysWatched.toLocaleString("en-US")} days`
          : "—",
    },
    {
      label: "Average rating",
      value:
        stats?.meanScore != null && Number.isFinite(stats.meanScore)
          ? `${stats.meanScore.toFixed(1)} / 10`
          : "Not rated",
    },
    {
      label: "Titles completed",
      value: (
        stats?.completedCount ??
        entries.filter((entry) => entry.status === "completed").length
      ).toLocaleString("en-US"),
      context: `of ${(stats?.totalEntries ?? entries.length).toLocaleString("en-US")} tracked`,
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
      list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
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

  function updateCompareUrl(target: string | null) {
    if (typeof window === "undefined") return
    const nextUrl = new URL(window.location.href)
    if (target) {
      nextUrl.searchParams.set("compare", target)
    } else {
      nextUrl.searchParams.delete("compare")
    }
    window.history.replaceState({}, "", nextUrl.toString())
  }

  async function runCompare(rawTarget = compareInput) {
    const clean = rawTarget.trim().replace(/^@+/, "").toLowerCase()
    if (!clean || comparing) return
    if (clean === profile.handle.toLowerCase()) {
      compareError = "Enter a different handle to compare against."
      return
    }

    comparing = true
    compareError = ""
    try {
      const targetData = await fetchPublicProfile(clean)
      compareData = targetData
      compareInput = targetData.profile.handle
      updateCompareUrl(targetData.profile.handle)
    } catch (err) {
      compareError =
        err instanceof Error && err.message
          ? err.message
          : "Profile not found or private."
    } finally {
      comparing = false
    }
  }

  async function compareWithMyProfile() {
    if (!signedIn || comparing) return
    comparing = true
    compareError = ""
    try {
      const res = await fetch("/api/profile/me")
      if (!res.ok) throw new Error("Create a public profile in Settings first.")
      const me = (await res.json()) as {
        handle?: string
        isPublic?: boolean
      } | null
      if (!me?.handle || me.isPublic === false) {
        throw new Error("Make your profile public in Settings to compare.")
      }
      if (me.handle.toLowerCase() === profile.handle.toLowerCase()) {
        throw new Error("You are viewing your own profile.")
      }
      const targetData = await fetchPublicProfile(me.handle)
      compareData = targetData
      compareInput = targetData.profile.handle
      updateCompareUrl(targetData.profile.handle)
    } catch (err) {
      compareError =
        err instanceof Error ? err.message : "Could not load your profile."
    } finally {
      comparing = false
    }
  }

  function clearCompare() {
    compareData = null
    compareInput = ""
    compareError = ""
    updateCompareUrl(null)
  }

  async function copyCompareLink() {
    if (!compareData || typeof window === "undefined") return
    const url = new URL(window.location.href)
    url.searchParams.set("compare", compareData.profile.handle)
    try {
      await navigator.clipboard.writeText(url.toString())
      compareCopied = true
      setTimeout(() => (compareCopied = false), 2000)
      toast.success("Comparison link copied")
    } catch {
      toast.error("Couldn't copy comparison link")
    }
  }
</script>

{#snippet profileHeader()}
  <div
    class="relative overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm"
  >
    <div class="relative h-36 w-full overflow-hidden bg-muted sm:h-48 md:h-56">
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
      class="relative z-10 -mt-12 flex flex-col flex-wrap gap-4 px-5 pb-6 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-7"
    >
      <div
        class="flex w-full min-w-0 flex-1 flex-col items-start gap-4 sm:w-auto sm:flex-row sm:items-end sm:gap-5"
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
            {getAvatarInitials(profile.displayName)}
          </AvatarFallback>
        </Avatar>

        <div class="flex w-full min-w-0 flex-1 flex-col pb-1 sm:min-w-48">
          <div class="flex min-w-0 items-center gap-2">
            <h1
              class="min-w-0 text-2xl leading-snug font-bold tracking-tight wrap-anywhere text-foreground sm:text-3xl md:text-4xl"
            >
              {profile.displayName}
            </h1>
            {#if isVerifiedCreatorHandle(profile.handle)}
              <VerifiedBadge size="lg" />
            {/if}
          </div>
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
            <div class="mt-3 flex min-w-0 flex-wrap items-center gap-1.5">
              {#each profile.favoriteGenres as genre (genre)}
                <span
                  class="max-w-full truncate rounded-full border border-border/60 bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                >
                  #{genre}
                </span>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <div class="flex max-w-full flex-wrap items-center gap-2 sm:justify-end">
        <Button size="sm" class={profileAction} href="#profile-library">
          View library
        </Button>
        {#if isOwnProfile}
          <Button
            variant="outline"
            size="sm"
            class={profileAction}
            href="/settings/profile"
          >
            <HugeiconsIcon
              icon={PencilEdit02Icon}
              size={14}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Edit Profile</span>
          </Button>
        {/if}

        <Button
          variant="outline"
          size="sm"
          class={profileAction}
          onclick={copyProfileLink}
        >
          {#if copied}
            <HugeiconsIcon
              icon={Tick02Icon}
              size={14}
              strokeWidth={2}
              class="text-emerald-500"
              aria-hidden="true"
            />
            <span>Copied</span>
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

    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 px-5 py-2 sm:px-8"
    >
      {#each trackerLinks as tracker (tracker.label)}
        <Button
          variant="ghost"
          size="sm"
          class={profileAction}
          href={tracker.href}
          target="_blank"
          rel="noopener noreferrer"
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
        </Button>
      {/each}
      <Button
        variant="ghost"
        size="sm"
        class={profileAction}
        href={`/u/${profile.handle}/airing.ics`}
        target="_blank"
        rel="noopener noreferrer"
        title="Subscribe to this watching schedule in your calendar"
      >
        <HugeiconsIcon
          icon={Calendar03Icon}
          size={14}
          strokeWidth={2}
          aria-hidden="true"
        />
        <span>Airing calendar</span>
      </Button>
    </div>
  </div>
{/snippet}

{#snippet statsSummary()}
  <section
    aria-labelledby="watch-stats-heading"
    class="border-t border-border pt-5"
  >
    <h2 id="watch-stats-heading" class="text-lg font-semibold tracking-tight">
      Watch stats
    </h2>
    <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 sm:gap-x-6">
      {#each watchSummary as stat (stat.label)}
        <div class="min-w-0">
          <dt class="text-sm text-muted-foreground">{stat.label}</dt>
          <dd class="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span
              class="font-numeric text-lg font-medium tracking-tight tabular-nums sm:text-xl"
            >
              {stat.value}
            </span>
            {#if stat.context}
              <span class="text-xs text-muted-foreground">{stat.context}</span>
            {/if}
          </dd>
        </div>
      {/each}
    </dl>
  </section>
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
              personalScore={entry.score ?? null}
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

    {#if bioHtml}
      <Card variant="large" size="xl">
        <h2
          class="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
        >
          About
        </h2>
        <MarkdownRenderer html={bioHtml} class="text-sm leading-relaxed" />
      </Card>
    {/if}

    <section
      id="profile-library"
      aria-labelledby="profile-library-heading"
      class="flex min-w-0 scroll-mt-20 flex-col gap-4"
    >
      <div class="flex flex-col gap-2">
        <h2
          id="profile-library-heading"
          class="text-xl font-bold tracking-tight"
        >
          Anime library
        </h2>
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
            class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="profile-library-search"
            name="searchFilter"
            bind:value={searchFilter}
            oninput={() => (shelfPage = 1)}
            placeholder="Search in this library..."
            aria-label="Search in this library"
            type="search"
            class="h-11 ps-9 sm:h-9"
          />
        </div>

        <div
          role="group"
          aria-label="Sort library"
          class="flex flex-wrap items-center gap-1.5"
        >
          <span class="mr-1 text-xs font-medium text-muted-foreground">
            Sort:
          </span>
          <Button
            variant={sortBy === "recent" ? "secondary" : "ghost"}
            aria-pressed={sortBy === "recent"}
            size="sm"
            class="h-11 min-w-11 px-2.5 text-xs transition-none sm:h-8"
            onclick={() => {
              sortBy = "recent"
              shelfPage = 1
            }}
          >
            Recent
          </Button>
          <Button
            variant={sortBy === "score" ? "secondary" : "ghost"}
            aria-pressed={sortBy === "score"}
            size="sm"
            class="h-11 min-w-11 px-2.5 text-xs transition-none sm:h-8"
            onclick={() => {
              sortBy = "score"
              shelfPage = 1
            }}
          >
            Score
          </Button>
          <Button
            variant={sortBy === "title" ? "secondary" : "ghost"}
            aria-pressed={sortBy === "title"}
            size="sm"
            class="h-11 min-w-11 px-2.5 text-xs transition-none sm:h-8"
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
          <TabsList
            class="group-data-horizontal/tabs:h-12 sm:group-data-horizontal/tabs:h-9"
          >
            {#each shelves as shelf (shelf.value)}
              <TabsTrigger
                value={shelf.value}
                class="min-h-11 px-2.5 py-1.5 text-xs transition-none sm:min-h-0 sm:text-sm"
              >
                {shelfLabel(shelf.value, shelf.items.length)}
              </TabsTrigger>
            {/each}
          </TabsList>
        </div>

        {#each shelves as shelf (shelf.value)}
          <TabsContent value={shelf.value}>
            <div class="pt-4">
              {@render animeShelf(shelf.items, shelf.empty)}
            </div>
          </TabsContent>
        {/each}
      </Tabs>
    </section>

    {@render statsSummary()}

    {#if entries.length > 0}
      <section
        aria-label="Taste breakdown and profile comparison"
        class="grid grid-cols-1 gap-4 lg:grid-cols-2"
      >
        <Card class="flex min-w-0 flex-col gap-5 p-6">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <h2 class="text-base font-bold tracking-tight text-foreground">
                Taste Breakdown
              </h2>
              <p class="text-xs wrap-break-word text-muted-foreground">
                Top genres, animation studios, and formats in @{profile.handle}&apos;s
                library
              </p>
            </div>
            {#if taste.scoredCount > 0}
              <Badge variant="outline" class="shrink-0 font-mono text-[11px]">
                {taste.scoredCount} rated
              </Badge>
            {/if}
          </div>

          {#if taste.topTags.length > 0}
            <div class="flex min-w-0 flex-col gap-2">
              <p
                class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
              >
                Top Genres
              </p>
              <div class="flex min-w-0 flex-wrap gap-2">
                {#each taste.topTags as item (item.name)}
                  <span
                    class="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-xl border border-border/60 bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground"
                  >
                    <span class="min-w-0 truncate">{item.name}</span>
                    <span
                      class="shrink-0 font-mono text-[11px] text-muted-foreground"
                    >
                      {item.count}
                    </span>
                    {#if item.meanScore !== null}
                      <span class="shrink-0 font-mono text-[11px] text-primary">
                        ★{item.meanScore}
                      </span>
                    {/if}
                  </span>
                {/each}
              </div>
            </div>
          {/if}

          {#if taste.topStudios.length > 0}
            <div class="flex min-w-0 flex-col gap-2">
              <p
                class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
              >
                Favorite Studios
              </p>
              <div class="flex min-w-0 flex-wrap gap-2">
                {#each taste.topStudios as item (item.name)}
                  <span
                    class="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-xl border border-border/50 bg-card px-2.5 py-1 text-xs text-foreground"
                  >
                    <span class="min-w-0 truncate font-medium">
                      {item.name}
                    </span>
                    <span
                      class="shrink-0 font-mono text-[11px] text-muted-foreground"
                    >
                      {item.count}
                    </span>
                  </span>
                {/each}
              </div>
            </div>
          {/if}

          {#if taste.formats.length > 0}
            <div class="flex min-w-0 flex-col gap-2">
              <p
                class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
              >
                Formats
              </p>
              <div
                class="flex min-w-0 flex-wrap gap-2 text-xs text-muted-foreground"
              >
                {#each taste.formats as item (item.format)}
                  <span class="max-w-full truncate font-mono">
                    {item.format} · {item.percent}%
                  </span>
                {/each}
              </div>
            </div>
          {/if}
        </Card>

        <Card class="flex flex-col gap-5 p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-base font-bold tracking-tight text-foreground">
                Compare Taste
              </h2>
              <p class="text-xs text-muted-foreground">
                See shared anime, affinity score, and high-rated picks with
                another @handle
              </p>
            </div>
            {#if signedIn && !compareData}
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={comparing}
                onclick={() => void compareWithMyProfile()}
              >
                Compare with mine
              </Button>
            {/if}
          </div>

          <form
            onsubmit={(e) => {
              e.preventDefault()
              void runCompare()
            }}
            class="flex gap-2"
          >
            <Input
              id="compare-profile-handle"
              name="compareHandle"
              bind:value={compareInput}
              placeholder="Enter handle (e.g. saku)"
              aria-label="Profile handle to compare"
              class="flex-1"
            />
            <Button type="submit" size="sm" disabled={comparing}>
              {comparing ? "Loading..." : "Compare"}
            </Button>
          </form>

          {#if compareError}
            <p class="text-xs font-medium text-destructive">{compareError}</p>
          {/if}

          {#if compareData && comparison}
            <div class="flex flex-col gap-4 border-t border-border/50 pt-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-2.5">
                  {#if comparison.affinityPercent !== null}
                    <span
                      class="rounded-full bg-primary/15 px-3 py-1 font-mono text-xs font-bold text-primary"
                    >
                      {comparison.affinityPercent}% Affinity
                    </span>
                  {/if}
                  <span class="text-xs text-muted-foreground">
                    {comparison.sharedCount} shared with
                    <a
                      href={`/u/${compareData.profile.handle}`}
                      class="font-semibold text-foreground hover:underline"
                    >
                      @{compareData.profile.handle}
                    </a>
                  </span>
                </div>

                <div class="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onclick={() => void copyCompareLink()}
                  >
                    {compareCopied ? "Copied" : "Share"}
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onclick={clearCompare}
                  >
                    Clear
                  </Button>
                </div>
              </div>

              {#if comparison.agreements.length > 0}
                <div class="flex flex-col gap-1.5">
                  <p
                    class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                  >
                    Shared Favorites
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    {#each comparison.agreements as item (item.anime.id)}
                      <a
                        href={getAnimeUrl(item.anime)}
                        class="rounded-lg border border-border/50 bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40"
                      >
                        {item.anime.title}
                        <span class="ml-1 font-mono text-[11px] text-primary">
                          {(item.primaryScore! / 10).toFixed(1)}/{(
                            item.otherScore! / 10
                          ).toFixed(1)}
                        </span>
                      </a>
                    {/each}
                  </div>
                </div>
              {/if}

              {#if comparison.disagreements.length > 0}
                <div class="flex flex-col gap-1.5">
                  <p
                    class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                  >
                    Biggest Score Splits
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    {#each comparison.disagreements as item (item.anime.id)}
                      <a
                        href={getAnimeUrl(item.anime)}
                        class="rounded-lg border border-border/50 bg-card px-2.5 py-1 text-xs text-foreground hover:border-primary/40"
                      >
                        {item.anime.title}
                        <span
                          class="ml-1 font-mono text-[11px] text-muted-foreground"
                        >
                          {(item.primaryScore! / 10).toFixed(1)} vs {(
                            item.otherScore! / 10
                          ).toFixed(1)}
                        </span>
                      </a>
                    {/each}
                  </div>
                </div>
              {/if}

              {#if comparison.recommendations.length > 0}
                <div class="flex flex-col gap-1.5">
                  <p
                    class="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                  >
                    Highly Rated by @{compareData.profile.handle}
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    {#each comparison.recommendations as rec (rec.anime.id)}
                      <a
                        href={getAnimeUrl(rec.anime)}
                        class="rounded-lg border border-border/50 bg-primary/5 px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40"
                      >
                        {rec.anime.title}
                        <span class="ml-1 font-mono text-[11px] text-primary">
                          ★{(rec.otherScore / 10).toFixed(1)}
                        </span>
                      </a>
                    {/each}
                  </div>
                </div>
              {/if}
            </div>
          {/if}
        </Card>
      </section>
    {/if}

    {#if pinnedIds.length > 0}
      {@render pinnedShowcase()}
    {/if}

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
                  {@const thumbSrc = cover.coverMedium ?? cover.cover}
                  <a
                    href={getAnimeUrl(cover)}
                    aria-label={cover.title}
                    class="block"
                  >
                    {#if !thumbSrc || brokenCollectionCovers[cover.id]}
                      <div
                        class="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground/60"
                        aria-hidden="true"
                      >
                        <HugeiconsIcon
                          icon={Layers01Icon}
                          size={14}
                          strokeWidth={2}
                        />
                      </div>
                    {:else}
                      <img
                        src={thumbSrc}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onerror={() => {
                          brokenCollectionCovers[cover.id] = true
                        }}
                        class="size-10 rounded-lg border border-border object-cover"
                      />
                    {/if}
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
                    class="mt-1 line-clamp-2 text-[11px] wrap-anywhere text-muted-foreground"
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
