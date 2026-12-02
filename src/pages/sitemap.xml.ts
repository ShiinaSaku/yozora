import type { APIRoute } from "astro"
import { catalogCollections, getAnimeCollection } from "@/lib/catalog"
import { SITE_URL } from "@/lib/seo/meta"
import { getAnimeUrl } from "@/lib/utils/slug"
import { allSeasonSlugs, seasonForDate, seasonSlug } from "@/lib/season"
import { TIMEZONES } from "@/lib/timezones"
import type { Anime } from "@/lib/types/anime"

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

function staticUrl(
  path: string,
  changeFrequency: string,
  priority: string,
  lastModified: Date
) {
  // `lastmod` is the signal engines actually use; changefreq/priority are
  // ignored by Google but harmless for other consumers.
  return `<url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc><lastmod>${lastModified.toISOString()}</lastmod><changefreq>${changeFrequency}</changefreq><priority>${priority}</priority></url>`
}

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
  const collections = await Promise.all(
    catalogCollections.map((collection) =>
      getAnimeCollection(collection).catch(() => [])
    )
  )
  const animeById = new Map<number, Anime>()
  for (const anime of collections.flat()) {
    animeById.set(anime.id, anime)
  }

  const now = new Date()
  const current = seasonForDate()

  const staticEntries = [
    staticUrl("/", "daily", "1.0", now),
    staticUrl("/seasonal", "daily", "0.9", now),
    staticUrl("/airing", "hourly", "0.9", now),
    // `/search` is a utility page with per-query noindex; keep it out of the
    // sitemap so crawl budget goes to catalog pages.
    staticUrl("/about", "monthly", "0.6", now),
    staticUrl("/privacy", "yearly", "0.2", now),
    staticUrl("/terms", "yearly", "0.2", now),
    staticUrl("/pricing", "yearly", "0.3", now),
  ]
  const seasonEntries = allSeasonSlugs().map((slug) => {
    const [, yearText] = slug.split("-")
    const year = Number.parseInt(yearText, 10)
    const isCurrent = seasonSlug(current.season, current.year) === slug
    const isPast = year < current.year

    return `<url><loc>${escapeXml(`${SITE_URL}/seasonal/${slug}`)}</loc><lastmod>${now.toISOString()}</lastmod><changefreq>${
      isCurrent ? "daily" : "monthly"
    }</changefreq><priority>${isPast ? "0.7" : "0.8"}</priority></url>`
  })

  const timezoneEntries = TIMEZONES.map(
    (timezone) =>
      `<url><loc>${escapeXml(`${SITE_URL}/airing/${timezone.slug}`)}</loc><lastmod>${now.toISOString()}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`
  )

  const anime = [...animeById.values()]
  const themeEntries = anime.map((entry) => {
    const location = `${SITE_URL}${getAnimeUrl(entry)}/themes`
    return `<url><loc>${escapeXml(location)}</loc><lastmod>${now.toISOString()}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`
  })

  const entries = [
    ...staticEntries,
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
