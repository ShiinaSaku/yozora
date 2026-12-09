import type { AnimeTheme } from "@/lib/types/anime"

export const MAX_JOURNAL_EPISODE = 10_000
export const MAX_JOURNAL_NOTE = 2_000

export interface JournalSummary {
  episodes: { episode: number; hasNote: boolean; favorite: boolean }[]
  rewatches: { id: string; episode: number; watchedAt: string }[]
  bookmarkedThemeIds: number[]
  hasOlderRewatches: boolean
}

export interface JournalTheme {
  id: number
  label: string
}

// Do not expose song names, art, video or episode ranges in the journal.
export function getJournalThemes(
  themes: Pick<AnimeTheme, "id" | "type" | "sequence">[]
): JournalTheme[] {
  return themes.flatMap(({ id, type, sequence }) =>
    type === "OP" || type === "ED"
      ? [{ id, label: sequence ? `${type}${sequence}` : type }]
      : []
  )
}

export function parseJournalNumber(
  raw: string | null | undefined,
  min: number,
  max: number
): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) && value >= min && value <= max
    ? value
    : null
}
