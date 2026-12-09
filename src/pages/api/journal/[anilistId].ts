import type { APIRoute } from "astro"
import {
  getJournalThemes,
  MAX_JOURNAL_EPISODE,
  parseJournalNumber,
} from "@/lib/journal"
import { journalMutation } from "@/lib/server/journal-input"
import { getUserId } from "@/lib/server/auth"
import {
  getJournalNote,
  getJournalSummary,
  updateJournal,
} from "@/lib/server/journal"
import { getAnimeThemes } from "@/lib/themes"

export const prerender = false

const headers = { "cache-control": "private, no-store" }
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers })
const invalid = () => json({ error: "Invalid journal request" }, 400)

function unavailable() {
  // Database exceptions can include bound parameters (including spoilers).
  console.error("[journal] Storage operation failed")
  return json(
    { error: "Journal temporarily unavailable. Please try again." },
    503
  )
}

export const GET: APIRoute = async ({ locals, params, url }) => {
  const userId = await getUserId(locals)
  if (!userId) return json({ error: "Unauthorized" }, 401)
  const anilistId = parseJournalNumber(params.anilistId, 1, 2_147_483_647)
  if (!anilistId) return invalid()

  const rawEpisode = url.searchParams.get("episode")
  try {
    if (rawEpisode !== null) {
      const episode = parseJournalNumber(rawEpisode, 1, MAX_JOURNAL_EPISODE)
      return episode
        ? json(await getJournalNote(userId, anilistId, episode))
        : invalid()
    }
    const page = parseJournalNumber(
      url.searchParams.get("page") ?? "0",
      0,
      10_000
    )
    return page === null
      ? invalid()
      : json(await getJournalSummary(userId, anilistId, page))
  } catch {
    return unavailable()
  }
}

export const POST: APIRoute = async ({ locals, params, request }) => {
  const userId = await getUserId(locals)
  if (!userId) return json({ error: "Unauthorized" }, 401)
  const anilistId = parseJournalNumber(params.anilistId, 1, 2_147_483_647)
  if (!anilistId) return invalid()

  const mediaType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase()
  if (mediaType !== "application/json")
    return json({ error: "Expected JSON" }, 415)

  const body: unknown = await request.json().catch(() => null)
  const mutation = journalMutation.safeParse(body)
  if (!mutation.success) return invalid()

  try {
    if (mutation.data.kind === "bookmark" && mutation.data.saved) {
      const { themeId } = mutation.data
      const { themes } = await getAnimeThemes(anilistId)
      if (!getJournalThemes(themes).some(({ id }) => id === themeId)) {
        return json(
          { error: "This opening or ending is not available for this anime." },
          422
        )
      }
    }
    await updateJournal(userId, anilistId, mutation.data)
    return new Response(null, { status: 204, headers })
  } catch {
    return unavailable()
  }
}
