import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { catalogCollections, getAnimeCollection } from "@/lib/catalog"
import { SITE_URL } from "@/lib/seo/meta"
import { getAnimeUrl } from "@/lib/utils/slug"
import { allSeasonSlugs, seasonForDate, seasonSlug } from "@/lib/season"
import { getAnimeThemeCoverage } from "@/lib/themes"
import { TIMEZONES } from "@/lib/timezones"
import type { Anime } from "@/lib/types/anime"
import { escapeXml, sitemapUrl, themeSitemapEntries } from "@/lib/seo/sitemap"

function animeUrl(anime: Anime) {
  const location = `${SITE_URL}${getAnimeUrl(anime)}`
  const image = anime.coverExtraLarge || anime.coverLarge || anime.cover
  const imageMarkup = image
    ? `<image:image><image:loc>${escapeXml(image)}</image:loc><image:title>${escapeXml(anime.title)}</image:title><image:caption>${escapeXml(`${anime.title} anime cover on Yozora`)}</image:caption></image:image>`
    : ""

  return `<url><loc>${escapeXml(location)}</loc><changefreq>weekly</changefreq><priority>0.8</priority>${imageMarkup}</url>`
}

export const prerender = false

/** Dynamic XML sitemap covering Yozora discovery pages and active AniList catalog titles. */
export const GET: APIRoute = async () => {
  let collections: Anime[][]
  let covered: Set<number>
  try {
    collections = await Promise.all(catalogCollections.map(getAnimeCollection))
    covered = await getAnimeThemeCoverage([
      ...new Set(collections.flat().map((entry) => entry.id)),
    ])
  } catch {
    // Keep a partial catalog or a theme outage out of long-lived caches.
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "300" },
    })
  }
  const animeById = new Map<number, Anime>()
  for (const anime of collections.flat()) {
    animeById.set(anime.id, anime)
  }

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
    sitemapUrl("/privacy", "yearly", "0.2"),
    sitemapUrl("/terms", "yearly", "0.2"),
    sitemapUrl("/pricing", "yearly", "0.3"),
  ]

  const updatePosts = await getCollection("updates")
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
      "cache-control":
        "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400",
      "x-content-type-options": "nosniff",
    },
  })
}
