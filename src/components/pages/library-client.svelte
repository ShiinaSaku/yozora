<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    Calendar03Icon,
    Download04Icon,
    GridViewIcon,
    LayoutTable01Icon,
    Loading03Icon,
    Search01Icon,
    Upload04Icon,
  } from "@hugeicons/core-free-icons"
  import {
    createTableState,
    functionalUpdate,
    type SortingState,
    type Updater,
  } from "@tanstack/svelte-table"
  import { actions } from "astro:actions"
  import { RadioGroup } from "bits-ui"
  import { toast } from "svelte-sonner"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import AnimeCardSkeleton from "@/components/anime/anime-card-skeleton.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import LibraryCollections from "@/components/pages/library-collections.svelte"
  import LibraryTable from "@/components/pages/library-table.svelte"
  import ImportDialog from "@/components/pages/import-dialog.svelte"
  import { Button } from "@/lib/components/ui/button"
  import { Input } from "@/lib/components/ui/input"
  import * as Pagination from "@/lib/components/ui/pagination"
  import { Skeleton } from "@/lib/components/ui/skeleton"
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "@/lib/components/ui/tabs"
  import { authStore, isLoadedStore } from "@/lib/clerk-client"
  import {
    fetchMyLibrary,
    SHELF_PAGE_SIZE,
    type LibraryData,
    type ShelfEntry,
  } from "@/lib/api"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import {
    parseLibrarySortParam,
    serializeLibrarySortParam,
  } from "@/lib/tables/library-table"
  import { cn } from "@/lib/utils"
  import type { Anime } from "@/lib/types/anime"

  let {
    data: initialData,
    suggestedAniListUsername = "",
    profileHandle = "",
    isProfilePublic = false,
  }: {
    data?: LibraryData
    /** Prefills the import dialog from the saved tracker username. */
    suggestedAniListUsername?: string
    profileHandle?: string
    isProfilePublic?: boolean
  } = $props()

  const signedIn = $derived(Boolean($authStore.userId))

  let filterQuery = $state("")
  let selectedAnime = $state<Anime | null>(null)
  let saveOpen = $state(false)
  let libraryData = $state<LibraryData | null>(
    untrack(() => initialData ?? null)
  )
  let isEntriesLoading = $state(untrack(() => !initialData))
  let incrementingId = $state<number | null>(null)

  type LibraryViewMode = "cards" | "table"

  const segmentedItemClassName = segmentedControlItemVariants({
    size: "sm",
    state: "checked",
  })

  // `Tabs.value` is bindable in the wrapper, so passing a literal locked the
  // panel to "watching" and made every other shelf unreachable.
  let activeTab = $state("watching")
  let shelfPage = $state(1)
  let viewMode = $state<LibraryViewMode>("cards")
  const [tableSorting, setTableSorting] = createTableState<SortingState>([])
  let importOpen = $state(false)
  let linkedAniList = $state(untrack(() => suggestedAniListUsername))
  let isQuickSyncing = $state(false)

  function syncViewUrl(nextView: LibraryViewMode, nextSorting: SortingState) {
    if (typeof window === "undefined") return
    const url = new URL(window.location.href)
    if (nextView === "table") {
      url.searchParams.set("view", "table")
      const encodedSort = serializeLibrarySortParam(nextSorting)
      if (encodedSort) {
        url.searchParams.set("sort", encodedSort)
      } else {
        url.searchParams.delete("sort")
      }
    } else {
      url.searchParams.delete("view")
      url.searchParams.delete("sort")
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    )
  }

  function handleViewModeChange(next: string) {
    const normalized: LibraryViewMode = next === "table" ? "table" : "cards"
    viewMode = normalized
    shelfPage = 1
    syncViewUrl(normalized, tableSorting())
  }

  function handleTableSortingChange(updater: Updater<SortingState>) {
    const nextSorting = functionalUpdate(updater, tableSorting())
    setTableSorting(nextSorting)
    syncViewUrl(viewMode, nextSorting)
  }

  onMount(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("view") === "table") {
      viewMode = "table"
    }
    const parsedSort = parseLibrarySortParam(params.get("sort"))
    if (parsedSort.length > 0) {
      setTableSorting(parsedSort)
    }
  })

  // When the page already rendered with server data there is nothing to fetch:
  // refetching on mount doubled every library request and made the island flash
  // its loading state over content that was already correct.
  const hasServerData = untrack(() => Boolean(initialData))

  $effect(() => {
    if (!signedIn || hasServerData) return

    const controller = new AbortController()
    fetchMyLibrary(controller.signal)
      .then((result) => {
        libraryData = result
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) isEntriesLoading = false
      })

    return () => controller.abort()
  })

  const entries = $derived(libraryData?.entries ?? [])
  const collections = $derived(libraryData?.collections ?? [])
  const animeMap = $derived(
    new Map((libraryData?.anime ?? []).map((anime) => [anime.id, anime]))
  )

  const filteredEntries = $derived(
    entries.filter((entry) => {
      if (!filterQuery) return true
      const anime = animeMap.get(entry.anilistId)
      return anime
        ? anime.title.toLowerCase().includes(filterQuery.toLowerCase())
        : false
    })
  )

  const watching = $derived(
    filteredEntries.filter(
      (entry) => entry.status === "watching" || entry.status === "rewatching"
    )
  )
  const completed = $derived(
    filteredEntries.filter((entry) => entry.status === "completed")
  )
  const planning = $derived(
    filteredEntries.filter((entry) => entry.status === "planning")
  )
  const paused = $derived(
    filteredEntries.filter((entry) => entry.status === "paused")
  )
  const dropped = $derived(
    filteredEntries.filter((entry) => entry.status === "dropped")
  )

  async function incrementProgress(anilistId: number) {
    incrementingId = anilistId
    try {
      const { data, error } = await actions.library.incrementProgress({
        anilistId,
      })
      if (error) throw new Error(error.message)
      toast.success("Episode Watched", {
        description: data.progress
          ? `Updated progress to Episode ${data.progress}.`
          : "Recorded episode progress in your library.",
      })
      libraryData = await fetchMyLibrary()
    } catch (err) {
      toast.error("Failed to Update Progress", {
        description:
          err instanceof Error && err.message
            ? err.message
            : "Could not record episode progress. Please try again.",
      })
    } finally {
      incrementingId = null
    }
  }

  function refreshLibrary(savedAniListUsername?: string) {
    if (savedAniListUsername) {
      linkedAniList = savedAniListUsername
    }
    fetchMyLibrary()
      .then((result) => {
        libraryData = result
      })
      .catch(() => {})
  }

  async function runQuickAniListSync() {
    const handle = linkedAniList.trim()
    if (!handle || isQuickSyncing) return
    isQuickSyncing = true
    try {
      const { data, error } = await actions.importLibrary.fromAniList({
        username: handle,
        rememberUsername: true,
      })
      if (error) throw new Error(error.message)
      linkedAniList = data.username
      toast.success(`Synced @${data.username} from AniList`, {
        description: `${data.added} added, ${data.updated} updated.`,
      })
      refreshLibrary(data.username)
    } catch (err) {
      toast.error("AniList sync failed", {
        description:
          err instanceof Error && err.message
            ? err.message
            : "Could not reach AniList. Try again in a moment.",
      })
    } finally {
      isQuickSyncing = false
    }
  }

  async function copyWatchingCalendarUrl() {
    if (!profileHandle || !isProfilePublic) {
      toast.info("Make your profile public first", {
        description:
          "Enable public profile visibility in Settings to share your personal /airing.ics calendar feed.",
      })
      return
    }

    const calendarUrl = `${window.location.origin}/u/${encodeURIComponent(profileHandle)}/airing.ics`
    try {
      await navigator.clipboard.writeText(calendarUrl)
      toast.success("Watching calendar URL copied", {
        description: "Subscribe in Apple Calendar or Google Calendar via URL.",
      })
    } catch {
      window.open(calendarUrl, "_blank", "noopener,noreferrer")
    }
  }
</script>

{#snippet shelfGrid(
  items: ShelfEntry[],
  emptyMessage: string,
  showQuickIncrement = false
)}
  {#if viewMode === "table"}
    <LibraryTable
      {items}
      {animeMap}
      globalFilter={filterQuery}
      page={shelfPage}
      onPageChange={(next) => (shelfPage = next)}
      sorting={tableSorting()}
      onSortingChange={handleTableSortingChange}
      {emptyMessage}
      {showQuickIncrement}
      {incrementingId}
      onIncrementProgress={(id) => void incrementProgress(id)}
      onEditEntry={(saved) => {
        selectedAnime = saved
        saveOpen = true
      }}
    />
  {:else}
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
      <div class="py-20 text-center text-sm text-muted-foreground">
        {emptyMessage || "No anime found in library"}
      </div>
    {:else}
      <div class="flex flex-col gap-6">
        <div
          class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
        >
          {#each pageItems as entry (entry.id)}
            {@const anime = animeMap.get(entry.anilistId)}
            {#if anime}
              <div class="group relative">
                <AnimeCard
                  {anime}
                  showProgress
                  progress={entry.progress}
                  totalEpisodes={entry.totalEpisodes ?? undefined}
                  onSaveClick={(saved) => {
                    selectedAnime = saved
                    saveOpen = true
                  }}
                />
                {#if showQuickIncrement}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={incrementingId !== null}
                    onclick={() => void incrementProgress(anime.id)}
                    class="mt-2 w-full"
                  >
                    <HugeiconsIcon
                      icon={incrementingId === anime.id
                        ? Loading03Icon
                        : Add01Icon}
                      size={14}
                      strokeWidth={2}
                      class={incrementingId === anime.id ? "animate-spin" : ""}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Watched Ep {entry.progress + 1}
                  </Button>
                {/if}
              </div>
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
  {/if}
{/snippet}

{#if !libraryData && (!$isLoadedStore || isEntriesLoading)}
  <div
    class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6"
  >
    <div class="flex flex-col gap-2">
      <Skeleton class="h-9 w-48 rounded-xl" />
      <Skeleton class="h-4 w-32 rounded-lg" />
    </div>
    <Skeleton class="h-10 w-full max-w-md rounded-xl" />
    <div
      class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
    >
      {#each Array.from({ length: 12 }, (_, index) => index) as index (index)}
        <AnimeCardSkeleton />
      {/each}
    </div>
  </div>
{:else}
  <div
    class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6"
  >
    <div role="status" aria-live="polite" class="sr-only">
      {incrementingId !== null ? "Updating library entry..." : ""}
    </div>

    <div
      class="flex flex-col justify-between gap-4 md:flex-row md:items-center"
    >
      <div>
        <h1 class="text-3xl font-black tracking-tight text-foreground">
          My Library
        </h1>
        <p class="text-xs text-muted-foreground">
          {entries.length} total tracked anime
        </p>
      </div>

      <div class="flex w-full flex-wrap items-center gap-2 md:w-auto">
        <div class="relative min-w-44 flex-1 md:w-64">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={2}
            class="pointer-events-none absolute top-2.5 left-3 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Filter library"
            placeholder="Filter library..."
            bind:value={filterQuery}
            oninput={() => (shelfPage = 1)}
            class="pl-9"
          />
        </div>
        <RadioGroup.Root
          id="library-view-mode"
          aria-label="Library view mode"
          value={viewMode}
          onValueChange={handleViewModeChange}
          class={cn(segmentedControlRootClassName, "shrink-0")}
        >
          <RadioGroup.Item
            id="library-view-cards"
            value="cards"
            class={cn(segmentedItemClassName, "px-2.5")}
          >
            <HugeiconsIcon icon={GridViewIcon} size={14} strokeWidth={2} />
            <span class="hidden sm:inline">Cards</span>
          </RadioGroup.Item>
          <RadioGroup.Item
            id="library-view-table"
            value="table"
            class={cn(segmentedItemClassName, "px-2.5")}
          >
            <HugeiconsIcon icon={LayoutTable01Icon} size={14} strokeWidth={2} />
            <span class="hidden sm:inline">Table</span>
          </RadioGroup.Item>
        </RadioGroup.Root>
        {#if linkedAniList.trim()}
          <Button
            variant="outline"
            disabled={isQuickSyncing}
            onclick={() => void runQuickAniListSync()}
          >
            <HugeiconsIcon
              icon={isQuickSyncing ? Loading03Icon : Download04Icon}
              size={14}
              strokeWidth={2}
              class={isQuickSyncing ? "animate-spin" : ""}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Sync @{linkedAniList.trim()}
          </Button>
        {/if}
        {#if profileHandle && isProfilePublic}
          <Button
            variant="outline"
            title="Copy personal Watching .ics calendar URL"
            onclick={() => void copyWatchingCalendarUrl()}
          >
            <HugeiconsIcon
              icon={Calendar03Icon}
              size={14}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Watching .ics
          </Button>
        {/if}
        <Button variant="outline" onclick={() => (importOpen = true)}>
          <HugeiconsIcon
            icon={Upload04Icon}
            size={14}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Import
        </Button>
      </div>
    </div>

    {#if entries.length === 0}
      <!-- Empty library is the one moment an import wins a user outright, so it
           gets a real call to action instead of an empty shelf. -->
      <div
        class="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border/70 px-6 py-12 text-center"
      >
        <div
          class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        >
          <HugeiconsIcon icon={Upload04Icon} size={22} strokeWidth={2} />
        </div>
        <p class="text-base font-bold text-foreground">
          Bring your anime list with you
        </p>
        <p class="max-w-md text-xs leading-relaxed text-muted-foreground">
          Import from AniList in a second, or upload your MyAnimeList export.
          Progress, scores and notes come across — nothing is posted back.
        </p>
        <div class="mt-1 flex flex-wrap items-center justify-center gap-2">
          {#if linkedAniList.trim()}
            <Button
              disabled={isQuickSyncing}
              onclick={() => void runQuickAniListSync()}
            >
              <HugeiconsIcon
                icon={isQuickSyncing ? Loading03Icon : Download04Icon}
                size={14}
                strokeWidth={2}
                class={isQuickSyncing ? "animate-spin" : ""}
                data-icon="inline-start"
                aria-hidden="true"
              />
              Sync @{linkedAniList.trim()} from AniList
            </Button>
          {/if}
          <Button
            variant={linkedAniList.trim() ? "outline" : "default"}
            onclick={() => (importOpen = true)}
          >
            Import my list
          </Button>
        </div>
      </div>
    {/if}

    <Tabs
      bind:value={activeTab}
      onValueChange={() => (shelfPage = 1)}
      class="w-full"
    >
      <div class="no-scrollbar w-full overflow-x-auto">
        <TabsList>
          <TabsTrigger value="watching">
            Watching ({watching.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({completed.length})
          </TabsTrigger>
          <TabsTrigger value="planning">
            Plan to Watch ({planning.length})
          </TabsTrigger>
          <TabsTrigger value="paused">Paused ({paused.length})</TabsTrigger>
          <TabsTrigger value="dropped">Dropped ({dropped.length})</TabsTrigger>
          <TabsTrigger value="collections">
            Collections ({collections.length})
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="watching">
        <div class="pt-6">
          {@render shelfGrid(
            watching,
            "No anime currently in watching status",
            true
          )}
        </div>
      </TabsContent>

      <TabsContent value="completed">
        <div class="pt-6">
          {@render shelfGrid(completed, "No completed anime in library")}
        </div>
      </TabsContent>

      <TabsContent value="planning">
        <div class="pt-6">
          {@render shelfGrid(planning, "No anime in plan to watch")}
        </div>
      </TabsContent>

      <TabsContent value="paused">
        <div class="pt-6">
          {@render shelfGrid(paused, "No paused anime")}
        </div>
      </TabsContent>

      <TabsContent value="dropped">
        <div class="pt-6">
          {@render shelfGrid(dropped, "No dropped anime")}
        </div>
      </TabsContent>

      <TabsContent value="collections">
        <div class="pt-6">
          <LibraryCollections
            collections={libraryData?.collections ?? []}
            {entries}
            anime={libraryData?.anime ?? []}
            onChanged={refreshLibrary}
          />
        </div>
      </TabsContent>
    </Tabs>

    <ImportDialog
      bind:open={importOpen}
      suggestedAniListUsername={linkedAniList}
      onImported={refreshLibrary}
    />

    <SaveDialog
      anime={selectedAnime}
      open={saveOpen}
      onOpenChange={(open) => (saveOpen = open)}
      onChanged={refreshLibrary}
    />
  </div>
{/if}
