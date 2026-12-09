import {
  columnFilteringFeature,
  constructTable,
  coreFeatures,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  type SortingState,
} from "@tanstack/svelte-table"
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings"
import type { RadioTrack } from "@/lib/radio"

export interface RadioQueueRow {
  track: RadioTrack
  key: string
  title: string
  animeTitle: string
  code: string
  searchText: string
}

/**
 * Stable module-scoped TanStack Table v9 feature manifest for Radio Up Next.
 * Includes only global filtering and column sorting with their row models.
 */
export const radioQueueTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
  },
})

const radioColumnHelper = createColumnHelper<
  typeof radioQueueTableFeatures,
  RadioQueueRow
>()

export function buildRadioQueueRows(tracks: RadioTrack[]): RadioQueueRow[] {
  return tracks.map((track) => {
    const title = track.theme.title || track.theme.slug
    const code = `${track.theme.type}${track.theme.sequence || 1}`
    return {
      track,
      key: track.key,
      title,
      animeTitle: track.animeTitle,
      code,
      searchText: `${title} ${track.animeTitle} ${code}`,
    }
  })
}

export const radioQueueTableColumns = radioColumnHelper.columns([
  radioColumnHelper.accessor("searchText", {
    id: "track",
    header: "Track",
    sortFn: "alphanumeric",
  }),
  radioColumnHelper.accessor("code", {
    id: "code",
    header: "Slot",
    sortFn: "alphanumeric",
  }),
])

/**
 * Headless core table instance for unit tests and non-DOM queue sorting/filtering checks.
 */
export function createHeadlessRadioQueueTable(options: {
  data: RadioQueueRow[]
  globalFilter?: string
  sorting?: SortingState
}) {
  return constructTable({
    features: {
      coreReactivityFeature: storeReactivityBindings(),
      ...coreFeatures,
      ...radioQueueTableFeatures,
    },
    data: options.data,
    columns: radioQueueTableColumns,
    globalFilterFn: "includesString",
    initialState: {
      globalFilter: options.globalFilter ?? "",
      sorting: options.sorting ?? [],
    },
  })
}
