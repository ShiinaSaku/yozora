import {
  columnFilteringFeature,
  constructTable,
  coreFeatures,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  type ColumnSort,
  type SortingState,
} from "@tanstack/svelte-table"
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings"
import type { ShelfEntry } from "@/lib/api"
import type { Anime } from "@/lib/types/anime"

export interface LibraryTableRow {
  entry: ShelfEntry
  anime: Anime
  title: string
  status: string
  progress: number
  score: number
}

/**
 * Stable module-scoped feature manifest for the headless My Library data grid.
 * Includes only filtering, sorting, and pagination plugins plus the individual
 * built-in row models and comparison functions the grid actually calls.
 */
export const libraryTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
  },
})

const libraryColumnHelper = createColumnHelper<
  typeof libraryTableFeatures,
  LibraryTableRow
>()

const STATUS_LABELS: Record<string, string> = {
  watching: "Watching",
  rewatching: "Rewatching",
  completed: "Completed",
  planning: "Plan to Watch",
  paused: "Paused",
  dropped: "Dropped",
}

export function buildLibraryTableRows(
  entries: ShelfEntry[],
  animeMap: Map<number, Anime>
): LibraryTableRow[] {
  const rows: LibraryTableRow[] = []
  for (const entry of entries) {
    const anime = animeMap.get(entry.anilistId)
    if (!anime) continue
    rows.push({
      entry,
      anime,
      title: anime.title,
      status: STATUS_LABELS[entry.status] ?? entry.status,
      progress: entry.progress,
      score: entry.score && entry.score > 0 ? entry.score / 10 : -1,
    })
  }
  return rows
}

const VALID_SORT_COLUMNS = new Set(["title", "status", "progress", "score"])

/** Parse a compact URL sort parameter such as `score.desc` or `title.asc`. */
export function parseLibrarySortParam(raw: string | null): SortingState {
  if (!raw) return []
  const [id, dir] = raw.trim().split(".")
  if (!id || !VALID_SORT_COLUMNS.has(id)) return []
  return [{ id, desc: dir === "desc" }]
}

export function serializeLibrarySortParam(
  sorting: SortingState
): string | null {
  const first: ColumnSort | undefined = sorting[0]
  if (!first || !VALID_SORT_COLUMNS.has(first.id)) return null
  return `${first.id}.${first.desc ? "desc" : "asc"}`
}

export const libraryTableColumns = libraryColumnHelper.columns([
  libraryColumnHelper.accessor("title", {
    id: "title",
    header: "Anime",
    sortFn: "alphanumeric",
  }),
  libraryColumnHelper.accessor("status", {
    id: "status",
    header: "Status",
    sortFn: "alphanumeric",
  }),
  libraryColumnHelper.accessor("progress", {
    id: "progress",
    header: "Progress",
    sortFn: "basic",
    enableGlobalFilter: false,
  }),
  libraryColumnHelper.accessor("score", {
    id: "score",
    header: "Score",
    sortFn: "basic",
    enableGlobalFilter: false,
  }),
  libraryColumnHelper.display({
    id: "actions",
    header: "Actions",
    enableSorting: false,
    enableGlobalFilter: false,
  }),
])

/**
 * Construct a framework-agnostic core table instance for unit tests and
 * non-DOM verification of filtering, sorting, and pagination pipelines.
 */
export function createHeadlessLibraryTable(options: {
  data: LibraryTableRow[]
  globalFilter?: string
  sorting?: SortingState
  pageSize?: number
}) {
  return constructTable({
    features: {
      coreReactivityFeature: storeReactivityBindings(),
      ...coreFeatures,
      ...libraryTableFeatures,
    },
    data: options.data,
    columns: libraryTableColumns,
    globalFilterFn: "includesString",
    initialState: {
      globalFilter: options.globalFilter ?? "",
      sorting: options.sorting ?? [],
      pagination: {
        pageIndex: 0,
        pageSize: options.pageSize ?? 24,
      },
    },
  })
}
