import { getAnimeUrl } from "@/lib/utils/slug"
import { SITE_URL } from "./meta"

export function escapeXml(value: string) {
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
