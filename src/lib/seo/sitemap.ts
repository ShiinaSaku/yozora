import type { Anime } from "@/lib/types/anime"
import { allSeasonSlugs, seasonForDate, seasonSlug } from "@/lib/season"
import { TIMEZONES } from "@/lib/timezones"
import { getAnimeUrl } from "@/lib/utils/slug"
import { SITE_URL } from "./meta"

function escapeXml(value: string) {
  return value.replace(
    /[<>&'"]/g,
    (char) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "'": "&apos;",
        '"': "&quot;",
      })[char]!
  )
}

export function sitemapUrl(
  path: string,
  changeFrequency: string,
  priority: string,
  lastModified?: Date
) {
  const modified = lastModified
    ? `<lastmod>${lastModified.toISOString()}</lastmod>`
    : ""
  return `<url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc>${modified}<changefreq>${changeFrequency}</changefreq><priority>${priority}</priority></url>`
}

export function themeSitemapEntries(
  anime: { id: number; title: string }[],
  covered: ReadonlySet<number>
) {
  return anime
    .filter((entry) => covered.has(entry.id))
    .map((entry) =>
      sitemapUrl(`${getAnimeUrl(entry)}/themes`, "monthly", "0.6")
    )
}

function coverLocation(anime: SitemapAnime) {
  for (const source of [anime.coverExtraLarge, anime.coverLarge, anime.cover]) {
    const path = source?.trim()
    if (!path || /^[?#]/.test(path)) continue
    try {
      const base = /^[a-z][a-z\d+.-]*:/i.test(path) ? undefined : SITE_URL
      const url = new URL(path, base)
      if (/^https?:$/.test(url.protocol) && !url.username && !url.password) {
        return url.href
      }
    } catch {
      // A malformed preferred cover should not hide a valid fallback.
    }
  }
}

function animeUrl(anime: SitemapAnime) {
  const location = `${SITE_URL}${getAnimeUrl(anime)}`
  const image = coverLocation(anime)
  const imageMarkup = image
    ? `<image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`
    : ""

  return `<url><loc>${escapeXml(location)}</loc><changefreq>weekly</changefreq><priority>0.8</priority>${imageMarkup}</url>`
}

type SitemapAnime = Pick<
  Anime,
  "id" | "title" | "cover" | "coverLarge" | "coverExtraLarge"
>
type UpdatePost = { id: string; data: { updatedDate?: Date; pubDate: Date } }

export async function sitemapResponse(
  catalog: Promise<SitemapAnime[]>[],
  getCoverage: (ids: number[]) => Promise<ReadonlySet<number>>,
  getUpdates: () => Promise<UpdatePost[]>
) {
  const results = await Promise.allSettled(catalog)
  const collections = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : []
  )
  if (collections.length === 0) {
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "300" },
    })
  }

  const animeById = new Map(
    collections.flat().map((anime) => [anime.id, anime])
  )
  let partial = collections.length !== results.length
  const covered = await getCoverage([...animeById.keys()]).catch(() => {
    partial = true
    return new Set<number>()
  })

  const current = seasonForDate()

  const staticEntries = [
    sitemapUrl("/", "daily", "1.0"),
    sitemapUrl("/seasonal", "daily", "0.9"),
    sitemapUrl("/airing", "hourly", "0.9"),
    sitemapUrl("/radio", "daily", "0.8"),
    // `/search` is a utility page with per-query noindex; keep it out of the
    // sitemap so crawl budget goes to catalog pages.
    sitemapUrl("/updates", "weekly", "0.8"),
    sitemapUrl("/about", "monthly", "0.6"),
    sitemapUrl("/assets", "monthly", "0.4"),
    sitemapUrl("/community", "monthly", "0.5"),
    sitemapUrl("/privacy", "yearly", "0.2"),
    sitemapUrl("/terms", "yearly", "0.2"),
    sitemapUrl("/pricing", "yearly", "0.3"),
  ]

  const updatePosts = await getUpdates()
  const updateEntries = updatePosts.map((post) =>
    sitemapUrl(
      `/updates/${post.id}`,
      "monthly",
      "0.7",
      post.data.updatedDate ?? post.data.pubDate
    )
  )
  const seasonEntries = allSeasonSlugs().map((slug) => {
    const [, yearText] = slug.split("-")
    const year = Number.parseInt(yearText, 10)
    const isCurrent = seasonSlug(current.season, current.year) === slug
    const isPast = year < current.year

    return sitemapUrl(
      `/seasonal/${slug}`,
      isCurrent ? "daily" : "monthly",
      isPast ? "0.7" : "0.8"
    )
  })

  const timezoneEntries = TIMEZONES.map((timezone) =>
    sitemapUrl(`/airing/${timezone.slug}`, "hourly", "0.8")
  )
  const anime = [...animeById.values()]
  const themeEntries = themeSitemapEntries(anime, covered)

  const entries = [
    ...staticEntries,
    ...updateEntries,
    ...seasonEntries,
    ...timezoneEntries,
    ...anime.map(animeUrl),
    ...themeEntries,
  ]
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${entries.join("")}</urlset>`

  return new Response(body, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": partial
        ? "no-store"
        : "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
    },
  })
}
