import type { APIRoute } from "astro"
import { getAiringSchedule } from "@/lib/catalog"
import { getAnimeUrl } from "@/lib/utils/slug"

/**
 * Calendar feed for the live radar — `/airing.ics`.
 *
 * A subscribe-able calendar is the single most shareable artifact an airing
 * schedule can offer: one URL that keeps anime release times in the user's own
 * calendar. Times are emitted in UTC so no VTIMEZONE block is required.
 */
export const prerender = false

const SITE = "https://yozora.moe"
const CALENDAR_NAME = "Yozora — Upcoming Anime Episodes"

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n")
}

/** RFC 5545 line folding at 75 octets. */
function fold(line: string): string {
  if (line.length <= 75) return line

  const parts: string[] = [line.slice(0, 75)]
  let rest = line.slice(75)
  while (rest.length > 74) {
    parts.push(` ${rest.slice(0, 74)}`)
    rest = rest.slice(74)
  }
  if (rest.length > 0) parts.push(` ${rest}`)
  return parts.join("\r\n")
}

function utcStamp(epochSeconds: number): string {
  return new Date(epochSeconds * 1000)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
}

export const GET: APIRoute = async () => {
  const items = await getAiringSchedule(80).catch(() => [])

  const now = utcStamp(Math.floor(Date.now() / 1000))
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yozora//Anime Airing Radar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(CALENDAR_NAME)}`,
    "X-WR-TIMEZONE:UTC",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    `X-WR-CALDESC:${escapeText(
      "Upcoming anime episode broadcasts tracked by Yozora (https://yozora.moe). Times are UTC."
    )}`,
  ]

  for (const item of items) {
    const durationMinutes =
      item.media.duration && item.media.duration > 0 ? item.media.duration : 24
    const url = `${SITE}${getAnimeUrl(item.media)}`

    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@yozora.moe`,
      `DTSTAMP:${now}`,
      `DTSTART:${utcStamp(item.airingAt)}`,
      `DURATION:PT${durationMinutes}M`,
      fold(
        `SUMMARY:${escapeText(`${item.media.title} — Episode ${item.episode}`)}`
      ),
      fold(
        `DESCRIPTION:${escapeText(
          `Episode ${item.episode} of ${item.media.title} airs on Japanese television. Countdowns, cast and creditless themes: ${url}`
        )}`
      ),
      fold(`URL:${url}`),
      `LOCATION:${escapeText("Japanese TV broadcast")}`,
      "END:VEVENT"
    )
  }

  lines.push("END:VCALENDAR")

  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="yozora-airing.ics"',
      "cache-control":
        "public, max-age=600, s-maxage=900, stale-while-revalidate=3600",
    },
  })
}
