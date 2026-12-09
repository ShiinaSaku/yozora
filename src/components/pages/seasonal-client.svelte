<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Calendar03Icon, Search01Icon } from "@hugeicons/core-free-icons"
  import { RadioGroup } from "bits-ui"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import { Input } from "@/lib/components/ui/input"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"
  import type { SaveableAnime } from "@/lib/types/saveable-anime"
  import type { Anime } from "@/lib/types/anime"

  let { items = [] }: { items?: Anime[] } = $props()

  const formats = ["ALL", "TV", "MOVIE", "OVA"] as const
  type Format = (typeof formats)[number]

  const segmentedItemClassName = segmentedControlItemVariants({
    size: "sm",
    state: "checked",
  })

  let selectedAnime = $state<SaveableAnime | null>(null)
  let saveOpen = $state(false)
  let filterQuery = $state("")
  let selectedFormat = $state<Format>("ALL")

  const filteredItems = $derived(
    items.filter((anime) => {
      const matchesQuery =
        !filterQuery ||
        anime.title.toLowerCase().includes(filterQuery.toLowerCase())
      const format = anime.format.toUpperCase()
      const matchesFormat =
        selectedFormat === "ALL" ||
        (selectedFormat === "TV" && format.includes("TV")) ||
        (selectedFormat === "MOVIE" && format.includes("MOVIE")) ||
        (selectedFormat === "OVA" &&
          (format.includes("OVA") || format.includes("ONA")))
      return matchesQuery && matchesFormat
    })
  )

  function openSave(anime: Anime) {
    selectedAnime = anime
    saveOpen = true
  }
</script>

<div
  id="seasonal-charts-container"
  class="container mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6"
>
  <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
    <div class="flex items-center gap-3">
      <div
        class="flex size-11 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 text-amber-500 shadow-xs"
      >
        <HugeiconsIcon
          icon={Calendar03Icon}
          size={22}
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
      <div>
        <h1
          id="seasonal-page-title"
          class="text-2xl font-black tracking-tight text-foreground sm:text-3xl"
        >
          Seasonal Anime Charts
        </h1>
        <p class="text-xs text-muted-foreground">
          {filteredItems.length} series broadcasting this season
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <RadioGroup.Root
        id="seasonal-format-filter-group"
        aria-label="Filter anime by broadcast format"
        bind:value={selectedFormat}
        class={cn(
          segmentedControlRootClassName,
          "no-scrollbar max-w-full overflow-x-auto"
        )}
      >
        {#each formats as format (format)}
          <RadioGroup.Item
            id={`filter-format-${format.toLowerCase()}`}
            value={format}
            class={cn(segmentedItemClassName, "px-3 py-1 font-semibold")}
          >
            {format === "ALL" ? "All" : format}
          </RadioGroup.Item>
        {/each}
      </RadioGroup.Root>

      <div class="relative w-full sm:w-56">
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          strokeWidth={2}
          class="pointer-events-none absolute top-2.5 left-3 z-10 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="seasonal-search-input"
          type="search"
          placeholder="Filter charts..."
          aria-label="Filter seasonal anime by title"
          bind:value={filterQuery}
          class="h-9 rounded-xl border-border/50 bg-card/60 pl-8.5 backdrop-blur-md"
        />
      </div>
    </div>
  </div>

  {#if filteredItems.length === 0}
    <div
      class="flex flex-col items-center gap-2 py-24 text-center text-sm text-muted-foreground"
    >
      <p class="font-semibold">No seasonal anime matched your filters</p>
      <button
        id="clear-seasonal-filters-btn"
        type="button"
        onclick={() => {
          filterQuery = ""
          selectedFormat = "ALL"
        }}
        class="cursor-pointer text-xs text-primary underline underline-offset-4"
      >
        Clear filters
      </button>
    </div>
  {:else}
    <div
      id="seasonal-anime-grid"
      class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
    >
      {#each filteredItems as anime, index (anime.id)}
        <AnimeCard
          {anime}
          priority={index === 0}
          eager={index < 6}
          onSaveClick={openSave}
        />
      {/each}
    </div>
  {/if}

  <SaveDialog
    anime={selectedAnime}
    open={saveOpen}
    onOpenChange={(open) => (saveOpen = open)}
  />
</div>
