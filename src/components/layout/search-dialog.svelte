<script lang="ts">
  import { untrack } from "svelte"
  import { createQuery } from "@tanstack/svelte-query"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowRight01Icon,
    Calendar03Icon,
    Delete02Icon,
    Layers01Icon,
    Link01Icon,
    Loading03Icon,
    MusicNote01Icon,
    PaintBoardIcon,
    PinIcon,
    RadioIcon,
    Search01Icon,
    SecurityCheckIcon,
    SquareLock02Icon,
    UserIcon,
  } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import { Button } from "@/lib/components/ui/button"
  import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
  } from "@/lib/components/ui/command"
  import { fetchTrending, searchCatalog } from "@/lib/api"
  import { queryClient, queryKeys } from "@/lib/query/client"
  import { getAnimeUrl } from "@/lib/utils/slug"

  let { open = $bindable(false) }: { open?: boolean } = $props()

  interface PageItem {
    id: string
    title: string
    href: string
    icon: typeof Search01Icon
    badge?: string
  }

  interface SettingItem {
    id: string
    title: string
    description: string
    href: string
    keywords: string[]
    icon: typeof Search01Icon
  }

  interface TrendingAnimeItem {
    id: number
    title: string
    cover: string
    format: string
    year: number
    score: number
  }

  const PAGES: PageItem[] = [
    {
      id: "seasonal",
      title: "Seasonal Anime",
      href: "/seasonal",
      icon: Calendar03Icon,
    },
    {
      id: "airing",
      title: "Airing Schedule",
      href: "/airing",
      icon: RadioIcon,
      badge: "Live",
    },
    { id: "search", title: "Anime Radar", href: "/search", icon: Search01Icon },
    {
      id: "radio",
      title: "OP/ED Theme Radio",
      href: "/radio",
      icon: MusicNote01Icon,
    },
    {
      id: "library",
      title: "My Library",
      href: "/library",
      icon: Layers01Icon,
    },
  ]

  const SETTINGS: SettingItem[] = [
    {
      id: "profile-info",
      title: "Profile Settings",
      description: "Display name, avatar, banner & bio",
      href: "/settings/profile?tab=profile",
      keywords: ["profile", "name", "avatar", "bio", "banner", "handle"],
      icon: UserIcon,
    },
    {
      id: "account-security",
      title: "Account & Security",
      description: "Email, password, active sessions & authentication",
      href: "/settings/profile?tab=account",
      keywords: [
        "account",
        "security",
        "email",
        "password",
        "sessions",
        "login",
      ],
      icon: SecurityCheckIcon,
    },
    {
      id: "pinned-anime",
      title: "Pinned Anime",
      description: "Feature top anime favorites on profile",
      href: "/settings/profile?tab=showcase",
      keywords: ["pin", "showcase", "favorites", "feature", "top"],
      icon: PinIcon,
    },
    {
      id: "connected-trackers",
      title: "Connected Trackers",
      description: "Link AniList & MyAnimeList profiles",
      href: "/settings/profile?tab=connections",
      keywords: ["trackers", "anilist", "myanimelist", "mal", "sync", "link"],
      icon: Link01Icon,
    },
    {
      id: "appearance-theme",
      title: "Appearance & Theme",
      description: "Switch light, dark or system color theme",
      href: "/settings/profile?tab=preferences",
      keywords: ["appearance", "theme", "dark", "light", "color", "mode"],
      icon: PaintBoardIcon,
    },
    {
      id: "privacy-visibility",
      title: "Privacy & Visibility",
      description: "Make anime library shelf public or private",
      href: "/settings/profile?tab=preferences",
      keywords: ["privacy", "visibility", "public", "private", "hidden"],
      icon: SquareLock02Icon,
    },
    {
      id: "danger-zone",
      title: "Delete Account Data",
      description: "Permanently erase your anime progress & profile",
      href: "/settings/profile?tab=danger",
      keywords: ["delete", "erase", "danger", "remove", "wipe", "data"],
      icon: Delete02Icon,
    },
  ]

  const TRENDING_ANIME_FALLBACK: TrendingAnimeItem[] = [
    {
      id: 182205,
      title: "That Time I Got Reincarnated as a Slime Season 4",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx182205-q2AeO1owuQbO.jpg",
      format: "TV",
      year: 2026,
      score: 8.3,
    },
    {
      id: 21,
      title: "One Piece",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx21-ELSYx3yMPcKM.jpg",
      format: "TV",
      year: 1999,
      score: 8.7,
    },
    {
      id: 189046,
      title: "Re:ZERO -Starting Life in Another World- Season 4",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx189046-yaHWtS5FII46.jpg",
      format: "TV",
      year: 2026,
      score: 9.0,
    },
    {
      id: 269,
      title: "Bleach",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx269-d2GmRkJbMopq.png",
      format: "TV",
      year: 2004,
      score: 7.9,
    },
    {
      id: 196187,
      title: "Smoking Behind the Supermarket with You",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx196187-0dgFi2CPp3xn.jpg",
      format: "TV",
      year: 2026,
      score: 8.2,
    },
    {
      id: 171110,
      title: "Ascendance of a Bookworm: Adopted Daughter",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx171110-7zOdInS6DQNL.jpg",
      format: "TV",
      year: 2026,
      score: 7.6,
    },
    {
      id: 209983,
      title: "HELL MODE Season 2",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx209983-sFOcKyqMufxb.jpg",
      format: "TV",
      year: 2026,
      score: 7.1,
    },
    {
      id: 199748,
      title: "I Became a Legend After My 10 Year-Long Last Stand",
      cover:
        "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx199748-PAFk9pGSUmFL.png",
      format: "ONA",
      year: 2026,
      score: 6.2,
    },
  ]

  type Entry =
    | { value: string; kind: "page"; page: PageItem }
    | { value: string; kind: "setting"; setting: SettingItem }
    | { value: string; kind: "anime"; anime: { id: number; title: string } }
    | { value: string; kind: "trending"; anime: TrendingAnimeItem }
    | { value: string; kind: "view-all" }

  interface CommandGroupData {
    value: string
    items: Entry[]
  }

  let query = $state("")
  let debouncedQuery = $state("")

  const isSearching = $derived(debouncedQuery.trim().length > 0)

  $effect(() => {
    // Read `query` synchronously: a value read inside the timeout callback is
    // not tracked, so the effect would never re-run on typing.
    const next = query
    const timer = setTimeout(() => {
      debouncedQuery = next
    }, 320)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    // Reset the palette whenever it closes.
    if (!open)
      untrack(() => {
        query = ""
        debouncedQuery = ""
      })
  })

  const searchQuery = createQuery(
    () => ({
      queryKey: queryKeys.search(debouncedQuery),
      queryFn: ({ signal }) => searchCatalog(debouncedQuery, signal),
      enabled: isSearching,
      staleTime: 10 * 60_000,
      placeholderData: (prev) => prev,
    }),
    () => queryClient
  )

  const trendingQuery = createQuery(
    () => ({
      queryKey: queryKeys.trending,
      queryFn: ({ signal }) => fetchTrending(signal),
      enabled: Boolean(open && !isSearching),
      staleTime: 30 * 60_000,
    }),
    () => queryClient
  )

  const results = $derived(isSearching ? (searchQuery.data ?? []) : [])
  const isLoading = $derived(isSearching && searchQuery.isFetching)
  const dynamicTrending = $derived(trendingQuery.data ?? null)

  const trendingAnimeList = $derived<TrendingAnimeItem[]>(
    dynamicTrending && dynamicTrending.length > 0
      ? dynamicTrending.slice(0, 8).map((anime) => ({
          id: anime.id,
          title: anime.title,
          cover: anime.coverMedium || anime.coverLarge || anime.cover || "",
          format: anime.format || "TV",
          year: anime.year || 2026,
          score: anime.score || 8.0,
        }))
      : TRENDING_ANIME_FALLBACK
  )

  const groups = $derived.by<CommandGroupData[]>(() => {
    const q = debouncedQuery.toLowerCase()

    if (!isSearching) {
      return [
        {
          value: "Pages",
          items: PAGES.map((page) => ({
            value: `page:${page.id}`,
            kind: "page" as const,
            page,
          })),
        },
        {
          value: "Trending Anime",
          items: trendingAnimeList.map((anime) => ({
            value: `trending:${anime.id}`,
            kind: "trending" as const,
            anime,
          })),
        },
        {
          value: "Settings",
          items: SETTINGS.slice(0, 4).map((setting) => ({
            value: `setting:${setting.id}`,
            kind: "setting" as const,
            setting,
          })),
        },
      ]
    }

    const nextGroups: CommandGroupData[] = []

    const matchedPages = PAGES.filter((page) =>
      page.title.toLowerCase().includes(q)
    )
    if (matchedPages.length > 0) {
      nextGroups.push({
        value: "Pages",
        items: matchedPages.map((page) => ({
          value: `page:${page.id}`,
          kind: "page",
          page,
        })),
      })
    }

    const matchedSettings = SETTINGS.filter(
      (setting) =>
        setting.title.toLowerCase().includes(q) ||
        setting.description.toLowerCase().includes(q) ||
        setting.keywords.some((keyword) => keyword.includes(q))
    )
    if (matchedSettings.length > 0) {
      nextGroups.push({
        value: "Settings",
        items: matchedSettings.map((setting) => ({
          value: `setting:${setting.id}`,
          kind: "setting",
          setting,
        })),
      })
    }

    if (results.length > 0) {
      nextGroups.push({
        value: "Anime",
        items: [
          ...results.map((anime) => ({
            value: `anime:${anime.id}`,
            kind: "anime" as const,
            anime: { id: anime.id, title: anime.title },
          })),
          { value: "view-all", kind: "view-all" as const },
        ],
      })
    }

    return nextGroups
  })

  const hasResults = $derived(groups.some((group) => group.items.length > 0))

  async function navigateTo(href: string) {
    const { navigate } = await import("astro:transitions/client")
    await navigate(href)
  }

  function handleSelect(entry: Entry) {
    open = false
    switch (entry.kind) {
      case "page":
        void navigateTo(entry.page.href)
        break
      case "setting":
        void navigateTo(entry.setting.href)
        break
      case "anime":
      case "trending":
        void navigateTo(getAnimeUrl(entry.anime))
        break
      case "view-all":
        void navigateTo(`/search?q=${encodeURIComponent(debouncedQuery)}`)
        break
    }
  }
</script>

<CommandDialog
  bind:open
  title="Search Yozora"
  description="Search anime, characters, pages and settings"
  shouldFilter={false}
  class="sm:max-w-xl"
>
  <CommandInput
    id="global-command-search"
    name="q"
    bind:value={query}
    placeholder="Search anime, characters, pages, settings..."
    aria-label="Search anime, characters, pages, settings"
  />

  {#if isLoading && results.length === 0 && isSearching}
    <div
      class="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground"
    >
      <HugeiconsIcon
        icon={Loading03Icon}
        size={14}
        strokeWidth={2}
        class="animate-spin"
        aria-hidden="true"
      />
      Searching the catalog…
    </div>
  {/if}

  {#if !hasResults && !isLoading}
    <CommandEmpty>
      <span class="text-sm font-medium text-foreground">
        No results found{debouncedQuery ? ` for “${debouncedQuery}”` : ""}
      </span>
      <span class="mt-1 block text-xs text-muted-foreground">
        Try searching anime titles, characters, or settings keywords.
      </span>
    </CommandEmpty>
  {/if}

  <CommandList class="max-h-none min-h-0 flex-1 sm:max-h-96">
    {#each groups as group (group.value)}
      <CommandGroup heading={group.value} value={group.value}>
        {#each group.items as entry (entry.value)}
          <CommandItem
            value={entry.value}
            onSelect={() => handleSelect(entry)}
            class="gap-2.5 py-2"
          >
            {#if entry.kind === "page"}
              <div
                class="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground transition-colors group-data-[selected=true]:text-foreground"
              >
                <HugeiconsIcon
                  icon={entry.page.icon}
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>
              <span class="flex-1 text-sm font-medium">{entry.page.title}</span>
              {#if entry.page.badge}
                <span
                  class="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400"
                >
                  {entry.page.badge}
                </span>
              {/if}
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
                class="text-muted-foreground/50 opacity-0 transition-opacity group-data-[selected=true]:opacity-100"
                aria-hidden="true"
              />
            {:else if entry.kind === "setting"}
              <div
                class="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-muted-foreground transition-colors group-data-[selected=true]:text-foreground"
              >
                <HugeiconsIcon
                  icon={entry.setting.icon}
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="text-sm font-medium text-foreground">
                  {entry.setting.title}
                </span>
                <span class="min-w-0 truncate text-xs text-muted-foreground">
                  {entry.setting.description}
                </span>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
                class="text-muted-foreground/50 opacity-0 transition-opacity group-data-[selected=true]:opacity-100"
                aria-hidden="true"
              />
            {:else if entry.kind === "anime"}
              <div class="flex min-w-0 flex-1 flex-col">
                <span
                  class="min-w-0 truncate text-sm font-medium text-foreground"
                >
                  {entry.anime.title}
                </span>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
                class="text-muted-foreground/50 opacity-0 transition-opacity group-data-[selected=true]:opacity-100"
                aria-hidden="true"
              />
            {:else if entry.kind === "trending"}
              <div
                class="relative size-9 shrink-0 overflow-hidden rounded-lg border border-border/40 bg-muted shadow-2xs"
              >
                <Image
                  variant="thumb"
                  src={entry.anime.cover}
                  alt={entry.anime.title}
                  fill
                  unoptimized
                  sizes="36px"
                />
              </div>
              <div class="flex min-w-0 flex-1 flex-col">
                <span
                  class="min-w-0 truncate text-sm font-medium text-foreground"
                >
                  {entry.anime.title}
                </span>
                <div
                  class="flex items-center gap-1.5 font-mono text-xs text-muted-foreground"
                >
                  <span>{entry.anime.format}</span>
                  <span>·</span>
                  <span>{entry.anime.year}</span>
                  <span>·</span>
                  <span class="font-semibold text-amber-500">
                    ★ {entry.anime.score.toFixed(1)}
                  </span>
                </div>
              </div>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
                class="text-muted-foreground/50 opacity-0 transition-opacity group-data-[selected=true]:opacity-100"
                aria-hidden="true"
              />
            {:else}
              <span
                class="flex-1 text-center text-xs font-semibold text-primary"
              >
                View all results for &ldquo;{debouncedQuery}&rdquo;
              </span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
                class="text-primary"
                aria-hidden="true"
              />
            {/if}
          </CommandItem>
        {/each}
      </CommandGroup>
    {/each}
  </CommandList>

  <div
    class="flex shrink-0 items-center justify-between gap-4 border-t border-border/50 px-3 py-2 text-xs text-muted-foreground"
  >
    <div class="hidden items-center gap-4 sm:flex">
      <span class="flex items-center gap-1.5 font-medium">
        <span>Open</span>
        <kbd
          class="flex h-5 items-center justify-center rounded border border-border/70 bg-muted/80 px-1.5 font-mono text-xs"
        >
          ↵
        </kbd>
      </span>
      <span class="flex items-center gap-1.5">
        <span>Navigate</span>
        <kbd
          class="flex h-5 items-center justify-center rounded border border-border/70 bg-muted/80 px-1 font-mono text-xs"
        >
          ↑↓
        </kbd>
      </span>
      <span class="flex items-center gap-1.5">
        <span>Close</span>
        <kbd
          class="flex h-5 items-center justify-center rounded border border-border/70 bg-muted/80 px-1.5 font-mono text-xs"
        >
          esc
        </kbd>
      </span>
    </div>
    <Button
      type="button"
      variant="ghost"
      size="xs"
      class="sm:hidden"
      onclick={() => (open = false)}
    >
      Close
    </Button>
    <span class="font-mono text-xs text-muted-foreground/60">Yozora</span>
  </div>
</CommandDialog>
