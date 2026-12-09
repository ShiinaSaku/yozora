<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    ArrowUp01Icon,
    ArrowUpDownIcon,
    Edit02Icon,
    Loading03Icon,
  } from "@hugeicons/core-free-icons"
  import {
    createTable,
    functionalUpdate,
    type PaginationState,
    type SortingState,
    type Updater,
  } from "@tanstack/svelte-table"
  import { Button } from "@/lib/components/ui/button"
  import { SHELF_PAGE_SIZE, type ShelfEntry } from "@/lib/api"
  import {
    buildLibraryTableRows,
    libraryTableColumns,
    libraryTableFeatures,
  } from "@/lib/tables/library-table"
  import type { Anime } from "@/lib/types/anime"

  let {
    items,
    animeMap,
    globalFilter = "",
    page = 1,
    onPageChange,
    sorting,
    onSortingChange,
    emptyMessage = "No anime found in library",
    showQuickIncrement = false,
    incrementingId = null,
    onIncrementProgress,
    onEditEntry,
  }: {
    items: ShelfEntry[]
    animeMap: Map<number, Anime>
    globalFilter?: string
    page?: number
    onPageChange: (nextPage: number) => void
    sorting: SortingState
    onSortingChange: (updater: Updater<SortingState>) => void
    emptyMessage?: string
    showQuickIncrement?: boolean
    incrementingId?: number | null
    onIncrementProgress: (anilistId: number) => void
    onEditEntry: (anime: Anime) => void
  } = $props()

  const rows = $derived(buildLibraryTableRows(items, animeMap))

  const paginationState: PaginationState = $derived({
    pageIndex: Math.max(0, page - 1),
    pageSize: SHELF_PAGE_SIZE,
  })

  const table = createTable({
    features: libraryTableFeatures,
    columns: libraryTableColumns,
    get data() {
      return rows
    },
    state: {
      get globalFilter() {
        return globalFilter
      },
      get sorting() {
        return sorting
      },
      get pagination() {
        return paginationState
      },
    },
    onSortingChange: (updater) => {
      onSortingChange(updater)
      onPageChange(1)
    },
    onPaginationChange: (updater) => {
      const next = functionalUpdate(updater, paginationState)
      onPageChange(next.pageIndex + 1)
    },
    globalFilterFn: "includesString",
  })

  // Subscribe reactively via TanStack Store-backed Svelte 5 atoms.
  const activeSorting = $derived(table.atoms.sorting.get())
  const activePagination = $derived(table.atoms.pagination.get())
  const paginatedRows = $derived(table.getRowModel().rows)
  const filteredCount = $derived(table.getFilteredRowModel().rows.length)
  const pageCount = $derived(Math.max(1, table.getPageCount()))

  const rangeStart = $derived(
    filteredCount === 0
      ? 0
      : activePagination.pageIndex * activePagination.pageSize + 1
  )
  const rangeEnd = $derived(
    Math.min(
      filteredCount,
      (activePagination.pageIndex + 1) * activePagination.pageSize
    )
  )

  const STATUS_BADGE_CLASSES: Record<string, string> = {
    watching:
      "border-primary/30 bg-primary/10 text-primary dark:border-primary/40",
    rewatching:
      "border-primary/30 bg-primary/10 text-primary dark:border-primary/40",
    completed:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    planning: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    paused:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dropped:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  }

  function getAriaSort(
    columnId: string
  ): "ascending" | "descending" | "none" | undefined {
    const match = activeSorting.find((item) => item.id === columnId)
    if (!match) return "none"
    return match.desc ? "descending" : "ascending"
  }
</script>

{#if filteredCount === 0}
  <div class="py-20 text-center text-sm text-muted-foreground">
    {emptyMessage}
  </div>
{:else}
  <div
    class="overflow-hidden rounded-2xl border border-border/70 bg-card/60 shadow-xs backdrop-blur-sm"
  >
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-left text-sm">
        <caption class="sr-only">My Anime Library table</caption>
        <thead class="border-b border-border/60 bg-muted/40">
          {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
            <tr>
              {#each headerGroup.headers as header (header.id)}
                {@const isSortable = header.column.getCanSort()}
                {@const sortDir = activeSorting.find(
                  (item) => item.id === header.column.id
                )}
                <th
                  scope="col"
                  aria-sort={isSortable
                    ? getAriaSort(header.column.id)
                    : undefined}
                  class={[
                    "px-4 py-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase",
                    header.column.id === "actions" && "text-right",
                    header.column.id === "score" && "w-24",
                    header.column.id === "status" && "w-36",
                    header.column.id === "progress" && "w-56",
                  ]}
                >
                  {#if isSortable}
                    <button
                      type="button"
                      onclick={header.column.getToggleSortingHandler()}
                      class="inline-flex cursor-pointer items-center gap-1.5 rounded-md transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span>{header.column.columnDef.header}</span>
                      {#if sortDir}
                        <HugeiconsIcon
                          icon={sortDir.desc ? ArrowDown01Icon : ArrowUp01Icon}
                          size={13}
                          strokeWidth={2.2}
                          class="text-primary"
                          aria-hidden="true"
                        />
                      {:else}
                        <HugeiconsIcon
                          icon={ArrowUpDownIcon}
                          size={13}
                          strokeWidth={2}
                          class="opacity-45"
                          aria-hidden="true"
                        />
                      {/if}
                    </button>
                  {:else}
                    <span>{header.column.columnDef.header}</span>
                  {/if}
                </th>
              {/each}
            </tr>
          {/each}
        </thead>

        <tbody class="divide-y divide-border/45">
          {#each paginatedRows as row (row.original.entry.id)}
            {@const item = row.original}
            {@const totalEps = item.entry.totalEpisodes ?? item.anime.episodes}
            {@const pct =
              totalEps && totalEps > 0
                ? Math.min(
                    100,
                    Math.round((item.entry.progress / totalEps) * 100)
                  )
                : 0}
            <tr class="group transition-colors hover:bg-muted/30">
              <td class="px-4 py-3">
                <div class="flex min-w-56 items-center gap-3">
                  <a
                    href="/anime/{item.anime.id}"
                    class="relative h-12 w-8.5 shrink-0 overflow-hidden rounded-md bg-muted/60 ring-1 ring-border/50"
                  >
                    <img
                      src={item.anime.cover}
                      alt={item.anime.title}
                      loading="lazy"
                      decoding="async"
                      class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </a>
                  <div class="min-w-0 flex-1">
                    <a
                      href="/anime/{item.anime.id}"
                      class="line-clamp-1 font-semibold text-foreground transition-colors hover:text-primary"
                    >
                      {item.anime.title}
                    </a>
                    <p
                      class="mt-0.5 font-mono text-[11px] text-muted-foreground"
                    >
                      {item.anime.format}{item.anime.year
                        ? ` · ${item.anime.year}`
                        : ""}
                    </p>
                  </div>
                </div>
              </td>

              <td class="px-4 py-3 whitespace-nowrap">
                <span
                  class={[
                    "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                    STATUS_BADGE_CLASSES[item.entry.status] ??
                      "border-border bg-muted text-foreground",
                  ]}
                >
                  {item.status}
                </span>
              </td>

              <td class="px-4 py-3 whitespace-nowrap">
                <div class="flex items-center gap-2.5">
                  <div class="flex min-w-28 flex-col gap-1">
                    <span
                      class="font-mono text-xs font-medium text-foreground tabular-nums"
                    >
                      Ep {item.entry.progress}{totalEps ? ` / ${totalEps}` : ""}
                    </span>
                    {#if totalEps && totalEps > 0}
                      <div
                        class="h-1.5 w-24 overflow-hidden rounded-full bg-muted"
                        aria-hidden="true"
                      >
                        <div
                          class="h-full rounded-full bg-primary transition-[width] duration-300"
                          style="width: {pct}%"
                        ></div>
                      </div>
                    {/if}
                  </div>

                  {#if showQuickIncrement}
                    <Button
                      size="xs"
                      variant="secondary"
                      disabled={incrementingId !== null}
                      onclick={() => onIncrementProgress(item.anime.id)}
                      aria-label="Increment episode watched for {item.anime
                        .title}"
                    >
                      <HugeiconsIcon
                        icon={incrementingId === item.anime.id
                          ? Loading03Icon
                          : Add01Icon}
                        size={12}
                        strokeWidth={2.2}
                        class={incrementingId === item.anime.id
                          ? "animate-spin"
                          : ""}
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      1
                    </Button>
                  {/if}
                </div>
              </td>

              <td class="px-4 py-3 whitespace-nowrap">
                {#if item.score >= 0}
                  <span
                    class="inline-flex items-center rounded-md bg-muted/70 px-2 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums"
                  >
                    {item.score.toFixed(1)}
                  </span>
                {:else}
                  <span class="font-mono text-xs text-muted-foreground/60">
                    —
                  </span>
                {/if}
              </td>

              <td class="px-4 py-3 text-right whitespace-nowrap">
                <Button
                  size="sm"
                  variant="ghost"
                  onclick={() => onEditEntry(item.anime)}
                  aria-label="Edit {item.anime.title} in library"
                >
                  <HugeiconsIcon
                    icon={Edit02Icon}
                    size={14}
                    strokeWidth={2}
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  Edit
                </Button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <div
      class="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground"
    >
      <p class="font-mono tabular-nums">
        Showing {rangeStart}–{rangeEnd} of {filteredCount}
      </p>

      {#if pageCount > 1}
        <div class="flex items-center gap-1.5">
          <Button
            size="xs"
            variant="outline"
            disabled={!table.getCanPreviousPage()}
            onclick={() => table.previousPage()}
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={13}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Prev
          </Button>
          <span class="px-2 font-mono text-[11px] tabular-nums">
            Page {activePagination.pageIndex + 1} / {pageCount}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={!table.getCanNextPage()}
            onclick={() => table.nextPage()}
          >
            Next
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={13}
              strokeWidth={2}
              data-icon="inline-end"
              aria-hidden="true"
            />
          </Button>
        </div>
      {/if}
    </div>
  </div>
{/if}
