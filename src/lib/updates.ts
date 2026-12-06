export const UPDATE_CATEGORIES = [
  "All",
  "Announcement",
  "Releases",
  "Engineering",
  "Community",
] as const

type UpdateCategory = Exclude<(typeof UPDATE_CATEGORIES)[number], "All">

export interface UpdateSummary {
  slug: string
  title: string
  description: string
  pubDate: string
  pubDateLabel: string
  updatedDate?: string
  category: UpdateCategory
  author: {
    name: string
    role: string
    handle?: string
    avatar?: string
  }
  featured: boolean
  accent: string
  highlights: string[]
  readingMinutes: number
}

export function estimateReadingMinutes(markdownBody = ""): number {
  const words = markdownBody.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 210))
}

export function formatUpdateDate(
  date: Date,
  style: "long" | "compact" = "long"
): string {
  return date.toLocaleDateString("en-GB", {
    year: "numeric",
    month: style === "compact" ? "short" : "long",
    day: "numeric",
    timeZone: "UTC",
  })
}
