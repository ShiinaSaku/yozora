/**
 * Fixed-timezone landing pages ("anime airing schedule in IST").
 *
 * The live radar page converts to the visitor's own zone client-side, which is
 * nice for humans but invisible to search engines. These pages render the same
 * schedule in a named zone on the server, giving global viewers and crawlers a
 * stable URL per zone.
 *
 * Server-only by design: `@internationalized/date` handles the zone math
 * (including DST transitions) here, while browser islands keep using the
 * dependency-free `Intl` helpers in `utils/date.ts` so the library never ships
 * to the client.
 */
import {
  DateFormatter,
  fromAbsolute,
  toCalendarDate,
  type ZonedDateTime,
} from "@internationalized/date"

export interface TimezoneOption {
  /** URL segment, e.g. `/airing/ist`. */
  slug: string
  /** IANA time zone. */
  zone: string
  /** Short label, e.g. "IST". */
  label: string
  /** Human region for titles/copy. */
  region: string
}

export const TIMEZONES: TimezoneOption[] = [
  { slug: "utc", zone: "UTC", label: "UTC", region: "Global" },
  { slug: "ist", zone: "Asia/Kolkata", label: "IST", region: "India" },
  { slug: "jst", zone: "Asia/Tokyo", label: "JST", region: "Japan" },
  { slug: "kst", zone: "Asia/Seoul", label: "KST", region: "South Korea" },
  { slug: "cst", zone: "Asia/Shanghai", label: "CST", region: "China" },
  { slug: "hkt", zone: "Asia/Hong_Kong", label: "HKT", region: "Hong Kong" },
  { slug: "sgt", zone: "Asia/Singapore", label: "SGT", region: "Singapore" },
  { slug: "pht", zone: "Asia/Manila", label: "PHT", region: "Philippines" },
  { slug: "wib", zone: "Asia/Jakarta", label: "WIB", region: "Indonesia" },
  { slug: "gst", zone: "Asia/Dubai", label: "GST", region: "Gulf" },
  {
    slug: "cet",
    zone: "Europe/Berlin",
    label: "CET",
    region: "Central Europe",
  },
  { slug: "gmt", zone: "Europe/London", label: "GMT", region: "UK" },
  { slug: "msk", zone: "Europe/Moscow", label: "MSK", region: "Russia" },
  { slug: "et", zone: "America/New_York", label: "ET", region: "US East" },
  { slug: "ct", zone: "America/Chicago", label: "CT", region: "US Central" },
  { slug: "pt", zone: "America/Los_Angeles", label: "PT", region: "US West" },
  { slug: "brt", zone: "America/Sao_Paulo", label: "BRT", region: "Brazil" },
  {
    slug: "aest",
    zone: "Australia/Sydney",
    label: "AEST",
    region: "Australia",
  },
  {
    slug: "nzst",
    zone: "Pacific/Auckland",
    label: "NZST",
    region: "New Zealand",
  },
]

export function getTimezone(slug: string): TimezoneOption | undefined {
  return TIMEZONES.find((timezone) => timezone.slug === slug)
}

/** Epoch seconds → zoneless absolute instant in the requested zone. */
function zoned(epochSeconds: number, zone: string): ZonedDateTime {
  return fromAbsolute(Math.round(epochSeconds * 1000), zone)
}

const formatterCache = new Map<string, DateFormatter>()

function formatter(
  zone: string,
  options: Intl.DateTimeFormatOptions
): DateFormatter {
  const key = `${zone}:${JSON.stringify(options)}`
  let cached = formatterCache.get(key)
  if (!cached) {
    cached = new DateFormatter("en-GB", { timeZone: zone, ...options })
    formatterCache.set(key, cached)
  }
  return cached
}

/** "Sat, 29 Nov" in the target zone. */
export function dayLabelInZone(epochSeconds: number, zone: string): string {
  const date = zoned(epochSeconds, zone).toDate()
  return formatter(zone, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date)
}

/** "21:53" in the target zone (24-hour clock). */
export function timeLabelInZone(epochSeconds: number, zone: string): string {
  const date = zoned(epochSeconds, zone).toDate()
  return formatter(zone, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date)
}

/**
 * Stable YYYY-MM-DD key for grouping by day in the target zone. Built from the
 * zone's calendar date rather than `Intl` string surgery, so DST transitions
 * and zones with unusual offsets group correctly.
 */
export function dateKeyInZone(epochSeconds: number, zone: string): string {
  return toCalendarDate(zoned(epochSeconds, zone)).toString()
}

/** "UTC+05:30" for the zone at the given instant. */
export function offsetLabel(zone: string, at: Date = new Date()): string {
  const offsetMinutes = fromAbsolute(at.getTime(), zone).offset / 60_000
  const sign = offsetMinutes < 0 ? "-" : "+"
  const absolute = Math.abs(offsetMinutes)
  const hours = Math.floor(absolute / 60)
  const minutes = absolute % 60
  return `UTC${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}
