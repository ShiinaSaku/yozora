import {
  siAnilist,
  siBilibili,
  siCrunchyroll,
  siDiscord,
  siGithub,
  siInstagram,
  siMax,
  siMyanimelist,
  siNetflix,
  siSpotify,
  siTiktok,
  siX,
  siYoutube,
} from "simple-icons"

export type BrandIconData = {
  /** SVG path data for a 24x24 viewBox. */
  path: string
  /** Optional non-square viewBox, e.g. `0 0 26 24`. */
  viewBox?: string
}

/**
 * Brand marks. Everything available in `simple-icons` is pulled from the
 * package; the four streaming services it does not ship (HIDIVE, Hulu,
 * Prime Video, Disney+) keep their official paths inline.
 */
export const brandIcons = {
  github: { path: siGithub.path },
  crunchyroll: { path: siCrunchyroll.path },
  netflix: { path: siNetflix.path },
  hidive: {
    path: "M2 5.5h3.6v4.9h5.8V5.5H15v13h-3.6v-5H5.6v5H2v-13zm15.4 0H21v13h-3.6v-13z",
  },
  hulu: {
    viewBox: "0 0 26 24",
    path: "M5.5 3v7.4c.8-.8 1.9-1.4 3.3-1.4 2.5 0 4.2 1.8 4.2 4.6V21H9.8v-6.8c0-1.2-.7-2-1.8-2s-1.8.8-1.8 2V21H3V3h2.5zm11 6h3.2V19c0 1.2.7 2 1.8 2s1.8-.8 1.8-2V9H26v12c0 2.8-1.7 4.6-4.2 4.6-1.4 0-2.5-.6-3.3-1.4V21h-3V9z",
  },
  primeVideo: {
    path: "M12.5 2C6.7 2 2 6.7 2 12.5S6.7 23 12.5 23 23 18.3 23 12.5 18.3 2 12.5 2zm-1.8 14.7c-4.4 0-8-1.8-8-4 0-.4.3-.7.7-.7.3 0 .5.1.7.3 1.6 1.3 4 2.1 6.6 2.1 2.5 0 4.7-.7 6.2-1.9.2-.2.5-.3.8-.3.4 0 .7.3.7.7 0 2.2-3.4 3.8-7.7 3.8zm7.1-3.2c-.1-.1-.3-.2-.5-.1l-1.5.8c-.3.2-.4.5-.3.8.3.7.7 1.4 1.2 2 .2.3.5.3.8.1.3-.2.3-.5.1-.8-.4-.5-.7-1.1-.9-1.7l1.1-.6c.3-.2.4-.4.3-.7-.1-.1-.2-.2-.3-.2z",
  },
  disneyPlus: {
    path: "M11.9 3C7 3 3.1 6.5 2.2 11.2c-.2 1.1-.3 2.2-.1 3.3.5 3.3 2.8 6.1 6 7.1.8.2 1.6.3 2.5.3 5.4 0 9.8-4.2 10.1-9.6H17c-.4 2.8-2.6 4.9-5.4 4.9-3 0-5.4-2.4-5.4-5.4s2.4-5.4 5.4-5.4c1.8 0 3.3.8 4.3 2.1l3.5-2.2C17.7 4.9 14.9 3 11.9 3zm8.5 7h-2.1V7.9h-1.6V10h-2.1v1.6h2.1v2.1h1.6v-2.1h2.1V10z",
  },
  max: { path: siMax.path },
  youtube: { path: siYoutube.path },
  bilibili: { path: siBilibili.path },
  anilist: { path: siAnilist.path },
  myAnimeList: { path: siMyanimelist.path },
  x: { path: siX.path },
  tiktok: { path: siTiktok.path },
  instagram: { path: siInstagram.path },
  spotify: { path: siSpotify.path },
  discord: { path: siDiscord.path },
} as const satisfies Record<string, BrandIconData>

export type BrandIconName = keyof typeof brandIcons
