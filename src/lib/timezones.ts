/**
 * Fixed-timezone landing pages ("anime airing schedule in IST").
 *
 * The live radar page converts to the visitor's own zone client-side, which is
 * nice for humans but invisible to search engines. These pages render the same
 * schedule in a named zone on the server, giving global viewers and crawlers a
 * stable URL per zone.
 */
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

const dayFormatter = (zone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    weekday: "short",
    day: "numeric",
    month: "short",
  })

const timeFormatter = (zone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })

const dateKeyFormatter = (zone: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })

/** "Sat, 29 Nov" in the target zone. */
export function dayLabelInZone(epochSeconds: number, zone: string): string {
  return dayFormatter(zone).format(new Date(epochSeconds * 1000))
}

/** "21:53" in the target zone (24h). */
export function timeLabelInZone(epochSeconds: number, zone: string): string {
  return timeFormatter(zone).format(new Date(epochSeconds * 1000))
}

/** Stable YYYY-MM-DD key for grouping by day in the target zone. */
export function dateKeyInZone(epochSeconds: number, zone: string): string {
  return dateKeyFormatter(zone).format(new Date(epochSeconds * 1000))
}

/** "UTC+05:30" for the zone at the given instant. */
export function offsetLabel(zone: string, at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      timeZoneName: "longOffset",
    }).formatToParts(at)
    const value = parts.find((part) => part.type === "timeZoneName")?.value
    return value?.replace("GMT", "UTC") || "UTC"
  } catch {
    return "UTC"
  }
}
