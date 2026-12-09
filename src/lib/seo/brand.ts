export const SITE_NAME = "Yozora"
export const SITE_ALTERNATE_NAME = "よぞら"
export const SITE_TAGLINE = "Anime after dark."
const SITE_TITLE = `${SITE_NAME} (${SITE_ALTERNATE_NAME}) — ${SITE_TAGLINE}`
export const SITE_DESCRIPTION =
  "Discover seasonal anime, follow episode air times, play opening and ending themes, and keep a watchlist on Yozora."

/** Normalize legacy page suffixes before sharing the title across head tags. */
export function pageTitle(value?: string) {
  const title = value
    ?.trim()
    .replace(/(?:\s+[|—–-]\s+Yozora(?: Anime| \((?:よぞら|夜空)\))?)+$/i, "")
  if (!title) return SITE_TITLE
  if (/^(?:About )?Yozora(?: \((?:よぞら|夜空)\))?(?:$| — )/i.test(title)) {
    return title
  }
  return `${title} | ${SITE_NAME}`
}
