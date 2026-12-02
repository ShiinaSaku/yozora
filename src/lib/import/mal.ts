/**
 * MyAnimeList list import.
 *
 * MAL has no unauthenticated list API, but every account can export
 * `animelist.xml` from the profile settings. Parsing that file is the only way to
 * migrate a MAL library without asking the user to authorise an OAuth app — and
 * the file is exactly what people already know how to download.
 *
 * This is deliberately a small hand-rolled tag reader rather than an XML
 * dependency: the export is a flat, machine-generated document of
 * `<anime>` blocks with scalar children, and pulling in a parser (plus its
 * entity-decoding and XXE surface) would be more risk than value.
 */

type MalStatus =
  "watching" | "completed" | "planning" | "paused" | "dropped" | "rewatching"

export interface MalListEntry {
  /** MAL's `series_animedb_id`. Needs resolving to an AniList id before import. */
  malId: number
  status: MalStatus
  progress: number
  /** 0-100 to match `anime_entries.score`; null when unrated. */
  score: number | null
  notes: string | null
  /** Kept for diagnostics — handy when a row cannot be resolved. */
  title: string | null
}

const STATUS_MAP: Record<string, MalStatus> = {
  watching: "watching",
  completed: "completed",
  "on-hold": "paused",
  dropped: "dropped",
  "plan to watch": "planning",
}

/** Reads a single scalar child tag, decoding the entities MAL emits. */
function readTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i").exec(block)
  if (!match) return null
  const value = match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim()
  return value.length > 0 ? value : null
}

function readNumber(block: string, tag: string): number | null {
  const raw = readTag(block, tag)
  if (raw === null) return null
  const value = Number.parseInt(raw, 10)
  return Number.isFinite(value) ? value : null
}

/**
 * Parse the contents of a MAL `animelist.xml`.
 *
 * Throws when the document contains no `<anime>` blocks at all — that means the
 * user picked the manga export, an unrelated file, or the upload was truncated,
 * and silently importing "0 entries" would look like the feature is broken.
 */
export function parseMalExport(xml: string): MalListEntry[] {
  if (!/<myanimelist[\s>]/i.test(xml) && !/<anime>/i.test(xml)) {
    throw new Error(
      "That does not look like a MyAnimeList export. Upload the animelist.xml from your MAL profile."
    )
  }

  const blocks = xml.match(/<anime>[\s\S]*?<\/anime>/gi) ?? []
  if (blocks.length === 0) {
    throw new Error(
      "No anime entries found in that file. Make sure it is the anime export, not the manga one."
    )
  }

  const entries: MalListEntry[] = []
  const seen = new Set<number>()

  for (const block of blocks) {
    const malId = readNumber(block, "series_animedb_id")
    if (!malId || malId <= 0 || seen.has(malId)) continue
    seen.add(malId)

    const rawStatus = readTag(block, "my_status")?.toLowerCase() ?? ""
    const score = readNumber(block, "my_score")
    const progress = readNumber(block, "my_watched_episodes") ?? 0

    entries.push({
      malId,
      status: STATUS_MAP[rawStatus] ?? "planning",
      progress: Math.max(0, progress),
      // MAL scores are 0-10; unrated is 0.
      score: score && score > 0 ? Math.min(100, Math.round(score * 10)) : null,
      notes: readTag(block, "my_comments"),
      title: readTag(block, "series_title"),
    })
  }

  if (entries.length === 0) {
    throw new Error("No valid anime entries could be read from that file.")
  }

  return entries
}
