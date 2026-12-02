<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    Loading03Icon,
    Search01Icon,
    Upload04Icon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import AnimeCardSkeleton from "@/components/anime/anime-card-skeleton.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import LibraryCollections from "@/components/pages/library-collections.svelte"
  import ImportDialog from "@/components/pages/import-dialog.svelte"
  import { Button } from "@/lib/components/ui/button"
  import { Input } from "@/lib/components/ui/input"
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "@/lib/components/ui/tabs"
  import { authStore, isLoadedStore } from "@/lib/clerk-client"
  import { fetchMyLibrary, type LibraryData } from "@/lib/api"
  import type { AnimeEntry } from "@/lib/db/schema"
  import type { Anime } from "@/lib/types/anime"

  let {
    data: initialData,
    suggestedAniListUsername = "",
  }: {
    data?: LibraryData
    /** Prefills the import dialog from the saved tracker username. */
    suggestedAniListUsername?: string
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

  // `Tabs.value` is bindable in the wrapper, so passing a literal locked the
  // panel to "watching" and made every other shelf unreachable.
  let activeTab = $state("watching")
  let importOpen = $state(false)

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

  function refreshLibrary() {
    fetchMyLibrary()
      .then((result) => {
        libraryData = result
      })
      .catch(() => {})
  }
</script>

{#snippet shelfGrid(
  items: AnimeEntry[],
  emptyMessage: string,
  showQuickIncrement = false
)}
  {#if items.length === 0}
    <div class="py-20 text-center text-sm text-muted-foreground">
      {emptyMessage || "No anime found in library"}
    </div>
  {:else}
    <div
      class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
    >
      {#each items as entry (entry.id)}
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
                  icon={incrementingId === anime.id ? Loading03Icon : Add01Icon}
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
  {/if}
{/snippet}

{#if !libraryData && (!$isLoadedStore || isEntriesLoading)}
  <div
    class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6"
  >
    <div class="flex flex-col gap-2">
      <div class="h-9 w-48 animate-pulse rounded-xl bg-muted"></div>
      <div class="h-4 w-32 animate-pulse rounded-lg bg-muted/60"></div>
    </div>
    <div
      class="h-10 w-full max-w-md animate-pulse rounded-xl bg-muted/40"
    ></div>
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

      <div class="flex w-full items-center gap-2 md:w-auto">
        <div class="relative flex-1 md:w-72">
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
            class="pl-9"
          />
        </div>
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
        <Button class="mt-1" onclick={() => (importOpen = true)}>
          Import my list
        </Button>
      </div>
    {/if}

    <Tabs bind:value={activeTab} class="w-full">
      <TabsList class="flex w-full max-w-3xl flex-wrap justify-start">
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
      {suggestedAniListUsername}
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
