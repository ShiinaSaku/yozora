const SITE = "https://yozora.moe"

export interface CalendarAiringEvent {
  uid: string
  episode: number
  airingAt: number
  title: string
  url: string
  durationMinutes?: number | null
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n")
}

/** RFC 5545 line folding at 75 octets. */
function foldIcsLine(line: string): string {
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

export function buildAiringCalendarIcs(options: {
  calendarName: string
  description: string
  events: CalendarAiringEvent[]
  nowEpochSeconds?: number
}): string {
  const now = utcStamp(options.nowEpochSeconds ?? Math.floor(Date.now() / 1000))
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yozora//Anime Airing Radar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(options.calendarName)}`),
    "X-WR-TIMEZONE:UTC",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    foldIcsLine(`X-WR-CALDESC:${escapeIcsText(options.description)}`),
  ]

  for (const event of options.events) {
    const durationMinutes =
      event.durationMinutes && event.durationMinutes > 0
        ? event.durationMinutes
        : 24
    const url = event.url.startsWith("http") ? event.url : `${SITE}${event.url}`

    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${now}`,
      `DTSTART:${utcStamp(event.airingAt)}`,
      `DURATION:PT${durationMinutes}M`,
      foldIcsLine(
        `SUMMARY:${escapeIcsText(`${event.title} — Episode ${event.episode}`)}`
      ),
      foldIcsLine(
        `DESCRIPTION:${escapeIcsText(
          `Episode ${event.episode} of ${event.title} airs on Japanese television. Countdowns, cast and creditless themes: ${url}`
        )}`
      ),
      foldIcsLine(`URL:${url}`),
      `LOCATION:${escapeIcsText("Japanese TV broadcast")}`,
      "END:VEVENT"
    )
  }

  lines.push("END:VCALENDAR")
  return `${lines.join("\r\n")}\r\n`
}
