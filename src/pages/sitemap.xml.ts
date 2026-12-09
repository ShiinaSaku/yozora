import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { catalogCollections, getAnimeCollection } from "@/lib/catalog"
import { sitemapResponse } from "@/lib/seo/sitemap"
import { getAnimeThemeCoverage } from "@/lib/themes"

export const prerender = false

export const GET: APIRoute = () =>
  sitemapResponse(
    catalogCollections.map(getAnimeCollection),
    getAnimeThemeCoverage,
    () => getCollection("updates")
  )
