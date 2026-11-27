<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    Loading03Icon,
    Search01Icon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import AnimeCardSkeleton from "@/components/anime/anime-card-skeleton.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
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
  }: {
    data?: { entries: AnimeEntry[]; anime: Anime[] }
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

  $effect(() => {
    if (!signedIn) return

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

      <div class="relative w-full md:w-72">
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
    </div>

    <Tabs value="watching" class="w-full">
      <TabsList class="flex w-full max-w-2xl flex-wrap justify-start">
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
    </Tabs>

    <SaveDialog
      anime={selectedAnime}
      open={saveOpen}
      onOpenChange={(open) => (saveOpen = open)}
      onChanged={refreshLibrary}
    />
  </div>
{/if}
