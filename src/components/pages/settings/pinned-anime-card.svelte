<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    Cancel01Icon,
    Loading03Icon,
    PinIcon,
    Search01Icon,
  } from "@hugeicons/core-free-icons"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import Image from "@/components/ui/image.svelte"
  import { MAX_PINS, type ProfileState } from "./types"
  import type { Anime } from "@/lib/types/anime"

  let {
    form,
    pinSearch = $bindable(""),
    debouncedSearch,
    searchResults,
    isFetching,
    pinnedDetails,
    onAddPin,
    onRemovePin,
  }: {
    form: ProfileState
    pinSearch: string
    debouncedSearch: string
    searchResults: Anime[]
    isFetching: boolean
    pinnedDetails: Anime[]
    onAddPin: (id: number) => void
    onRemovePin: (id: number) => void
  } = $props()
</script>

<Card>
  <CardHeader>
    <CardTitle>
      <span class="flex items-center gap-2">
        <HugeiconsIcon
          icon={PinIcon}
          size={16}
          strokeWidth={2}
          class="text-primary"
          aria-hidden="true"
        />
        Pinned Anime
      </span>
    </CardTitle>
    <CardDescription>
      Feature up to {MAX_PINS} anime at the top of your public profile — your all-time
      favorites, current obsessions, or recommendations.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <div class="flex flex-col gap-4">
      {#if form.pinnedAnimeIds.length > 0}
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {#each form.pinnedAnimeIds as id, index (id)}
            {@const detail = pinnedDetails.find((item) => item.id === id)}
            <div
              class="relative flex items-center gap-2.5 rounded-xl border border-border/50 bg-muted/30 p-2"
            >
              <div
                class="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
              >
                {#if detail}
                  <Image
                    src={detail.coverMedium || detail.cover}
                    alt={detail.title}
                    fill
                    unoptimized
                    sizes="48px"
                    class="object-cover"
                  />
                {:else}
                  <div
                    class="flex size-full items-center justify-center font-mono text-xs font-bold text-muted-foreground"
                  >
                    {index + 1}
                  </div>
                {/if}
              </div>
              <span
                class="line-clamp-2 min-w-0 text-xs font-semibold text-foreground"
              >
                {detail?.title || `Anime #${id}`}
              </span>
              <button
                type="button"
                onclick={() => onRemovePin(id)}
                aria-label={`Remove ${detail?.title || "anime"} from pins`}
                class="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full border border-border/50 bg-background/80 text-muted-foreground hover:text-destructive"
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  size={12}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            </div>
          {/each}
        </div>
      {/if}

      {#if form.pinnedAnimeIds.length < MAX_PINS}
        <Field>
          <FieldLabel for="pinned-search">Search anime to pin</FieldLabel>
          <div class="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              size={16}
              strokeWidth={2}
              class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="pinned-search"
              bind:value={pinSearch}
              placeholder="e.g. Steins;Gate, Frieren…"
              autocomplete="off"
              class="pl-9"
            />
          </div>
        </Field>
      {/if}

      {#if debouncedSearch.length >= 2 && form.pinnedAnimeIds.length < MAX_PINS}
        <div
          class="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/50 bg-background/60"
        >
          {#if isFetching && searchResults.length === 0}
            <div
              class="flex items-center gap-2 p-3 text-xs text-muted-foreground"
            >
              <HugeiconsIcon
                icon={Loading03Icon}
                size={14}
                strokeWidth={2}
                class="animate-spin"
                aria-hidden="true"
              />
              Searching…
            </div>
          {:else if searchResults.length === 0}
            <div class="p-3 text-xs text-muted-foreground">
              No results found.
            </div>
          {:else}
            {#each searchResults as result (result.id)}
              <button
                type="button"
                onclick={() => onAddPin(result.id)}
                disabled={form.pinnedAnimeIds.includes(result.id)}
                class="flex w-full cursor-pointer items-center gap-3 p-2 text-left transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <div
                  class="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted"
                >
                  {#if result.coverMedium || result.cover}
                    <Image
                      src={result.coverMedium || result.cover}
                      alt={result.title}
                      fill
                      unoptimized
                      sizes="40px"
                      class="object-cover"
                    />
                  {/if}
                </div>
                <span
                  class="min-w-0 flex-1 truncate text-xs font-semibold text-foreground"
                >
                  {result.title}
                  {#if result.year}
                    <span class="ml-1.5 font-normal text-muted-foreground">
                      ({result.year})
                    </span>
                  {/if}
                </span>
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={16}
                  strokeWidth={2}
                  class="shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            {/each}
          {/if}
        </div>
      {/if}
    </div>
  </CardContent>
</Card>
