import type { APIRoute } from "astro"
import { getAiringSchedule } from "@/lib/catalog"
import { buildAiringCalendarIcs } from "@/lib/calendar/ics"
import { getAnimeUrl } from "@/lib/utils/slug"

/**
 * Calendar feed for the live radar — `/airing.ics`.
 *
 * A subscribe-able calendar is the single most shareable artifact an airing
 * schedule can offer: one URL that keeps anime release times in the user's own
 * calendar. Times are emitted in UTC so no VTIMEZONE block is required.
 */
export const prerender = false

export const GET: APIRoute = async () => {
  const items = await getAiringSchedule(80).catch(() => [])
  const body = buildAiringCalendarIcs({
    calendarName: "Yozora — Upcoming Anime Episodes",
    description:
      "Upcoming anime episode broadcasts tracked by Yozora (https://yozora.moe). Times are UTC.",
    events: items.map((item) => ({
      uid: `${item.id}@yozora.moe`,
      episode: item.episode,
      airingAt: item.airingAt,
      title: item.media.title,
      url: getAnimeUrl(item.media),
      durationMinutes: item.media.duration,
    })),
  })

  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="yozora-airing.ics"',
      "cache-control":
        "public, max-age=600, s-maxage=900, stale-while-revalidate=3600",
    },
  })
}
