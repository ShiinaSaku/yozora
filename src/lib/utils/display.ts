/**
 * Formats an anime card's year and episode metadata cleanly, dropping invalid
 * sentinel years (<= 0), singularizing 1 episode, and grouping large counts.
 */
export function formatAnimeCardMeta(
  year?: number | null,
  episodes?: number | null
): string {
  const parts: string[] = []
  if (typeof year === "number" && Number.isFinite(year) && year > 0) {
    parts.push(String(Math.trunc(year)))
  }
  if (
    typeof episodes === "number" &&
    Number.isFinite(episodes) &&
    episodes > 0
  ) {
    const count = Math.trunc(episodes)
    parts.push(count === 1 ? "1 ep" : `${count.toLocaleString("en-US")} eps`)
  }
  return parts.join(" · ")
}

/**
 * Formats a profile creation date deterministically (UTC, fixed locale),
 * returning `null` for missing, invalid, or sentinel epoch-0 dates.
 */
export function formatJoinDate(
  value: Date | string | undefined
): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  const time = date.getTime()
  // Sentinel 1970-01-01 timestamps should not present as a real member date.
  if (Number.isNaN(time) || time <= 86_400_000) return null
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
}

/**
 * Extracts up to 2 grapheme-safe avatar fallback characters without splitting
 * multi-codepoint ZWJ or skin-tone emoji sequences.
 */
export function getAvatarInitials(displayName?: string | null): string {
  const trimmed = displayName?.trim() ?? ""
  if (!trimmed) return "U"

  const graphemes: string[] =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
            trimmed
          ),
          (part) => part.segment
        )
      : Array.from(trimmed)

  const visible = graphemes.filter((segment) => segment.trim().length > 0)
  if (visible.length === 0) return "U"
  return visible.slice(0, 2).join("").toUpperCase()
}

/**
 * Strips HTML markup, entities, and common inline markdown markers (`**bold**`,
 * `__italic__`, inline code) for plain-text hero synopses.
 */
export function cleanPlainText(raw?: string): string {
  if (!raw) return ""
  return raw
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/(\*\*|__|~~)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
}
