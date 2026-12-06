import type { APIRoute } from "astro"
import { buildAiringCalendarIcs } from "@/lib/calendar/ics"
import { getPublicWatchingAiringEvents } from "@/lib/server/profile"

export const prerender = false

export const GET: APIRoute = async ({ params }) => {
  const handle = params.handle
  if (!handle) {
    return new Response("Not found", { status: 404 })
  }

  const schedule = await getPublicWatchingAiringEvents(handle)
  if (!schedule) {
    return new Response("Calendar not available for this profile", {
      status: 404,
      headers: { "cache-control": "no-store" },
    })
  }

  const label = schedule.displayName || `@${schedule.handle}`
  const body = buildAiringCalendarIcs({
    calendarName: `${label} — Yozora Watching`,
    description: `Upcoming anime episodes in ${label}'s Yozora watching list (https://yozora.moe/u/${schedule.handle}). Times are UTC.`,
    events: schedule.events,
  })

  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="${schedule.handle}-watching.ics"`,
      "cache-control":
        "public, max-age=300, s-maxage=600, stale-while-revalidate=1800",
    },
  })
}
