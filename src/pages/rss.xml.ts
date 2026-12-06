import type { APIRoute } from "astro"
import { getCollection } from "astro:content"
import { SITE_URL } from "@/lib/seo/meta"

export const prerender = true

function escapeXml(value: string): string {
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

export const GET: APIRoute = async () => {
  const entries = (await getCollection("updates")).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  )

  const lastBuildDate = (entries[0]?.data.pubDate ?? new Date()).toUTCString()

  const items = entries
    .map((entry) => {
      const link = `${SITE_URL}/updates/${entry.id}`
      return [
        "<item>",
        `<title>${escapeXml(entry.data.title)}</title>`,
        `<link>${escapeXml(link)}</link>`,
        `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `<pubDate>${entry.data.pubDate.toUTCString()}</pubDate>`,
        `<category>${escapeXml(entry.data.category)}</category>`,
        `<description>${escapeXml(entry.data.description)}</description>`,
        "</item>",
      ].join("")
    })
    .join("")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Yozora Updates &amp; Changelog</title>
    <link>${SITE_URL}/updates</link>
    <description>Product releases, engineering deep dives, and announcements from Yozora (yozora.moe).</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    ${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  })
}
