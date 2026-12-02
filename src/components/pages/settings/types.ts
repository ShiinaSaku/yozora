/**
 * Shared state shape for the settings islands.
 *
 * The settings page keeps a single `form` object in the page component and hands
 * it to each card. Svelte 5 state is a proxy, so a card mutating `form.handle`
 * is visible to the parent and to every sibling without prop-drilling events.
 */

export interface ProfileState {
  handle: string
  displayName: string
  avatarUrl: string
  bannerUrl: string
  bio: string
  anilistUsername: string
  malUsername: string
  pinnedAnimeIds: number[]
  isPublic: boolean
}

export const MAX_PINS = 6

export const initialProfileState: ProfileState = {
  handle: "",
  displayName: "",
  avatarUrl: "",
  bannerUrl: "",
  bio: "",
  isPublic: true,
  anilistUsername: "",
  malUsername: "",
  pinnedAnimeIds: [],
}

/** Strips markdown syntax for a plain-text preview line. */
export function previewText(markdown: string): string {
  return markdown
    .replace(/[#*_`~>[\]()!-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}
