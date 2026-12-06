import type { APIRoute } from "astro"
import { SITE_URL } from "@/lib/seo/meta"

const DISALLOW_PRIVATE = [
  "Disallow: /api/",
  "Disallow: /library",
  "Disallow: /settings/",
  "Disallow: /sign-in",
  "Disallow: /sign-up",
].join("\n")

const AI_SEARCH_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Bingbot",
  "Applebot-Extended",
]

export const GET: APIRoute = () => {
  const aiBotBlocks = AI_SEARCH_BOTS.map(
    (bot) => `User-agent: ${bot}\nAllow: /\n${DISALLOW_PRIVATE}`
  ).join("\n\n")

  const body = `User-agent: *
Allow: /
${DISALLOW_PRIVATE}

# Explicit AI Search & Answer Engine Access
${aiBotBlocks}

# Training-only bulk scraper
User-agent: CCBot
Disallow: /

# Sitemaps, RSS & Agent Discovery
Sitemap: ${SITE_URL}/sitemap.xml

# Machine-Readable Context & Open Knowledge Format
# RSS Feed: ${SITE_URL}/rss.xml
# LLM Context: ${SITE_URL}/llms.txt
# Full LLM Specification: ${SITE_URL}/llms-full.txt
# Pricing & Open Source License: ${SITE_URL}/pricing.md
# Google Open Knowledge Format: ${SITE_URL}/okf/index.md
`
  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=86400",
    },
  })
}
