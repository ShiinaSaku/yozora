const BASE_FOOTER = [
  "",
  "## Machine-Readable Discovery",
  "- Quick Overview: https://yozora.moe/llms.txt",
  "- Full Architecture Spec: https://yozora.moe/llms-full.txt",
  "- Pricing & MIT License: https://yozora.moe/pricing.md",
  "- Open Knowledge Format (OKF): https://yozora.moe/okf/index.md",
  "- Updates & Changelog RSS: https://yozora.moe/rss.xml",
].join("\n")

const ROUTE_MARKDOWN: Record<string, string> = {
  "/": `# Yozora (よぞら) — Seasonal Anime Catalog, Broadcast Radar & Theme Radio

Yozora (https://yozora.moe) is a 100% free, ad-free, MIT-licensed web platform uniting real-time Japanese broadcast countdowns, HD creditless opening/ending themes from AnimeThemes, personal watchlist tracking, one-click AniList library sync, and taste comparison.

## Primary Surfaces
- **Home Showcase** (https://yozora.moe/): Curated seasonal spotlight, trending, current season, and top classics.
- **Live Airing Radar** (https://yozora.moe/airing): Episode countdowns synced to Tokyo JST (UTC+9) plus global (/airing.ics) and personal (/u/[handle]/airing.ics) calendars.
- **Theme Radio** (https://yozora.moe/radio): Continuous OP/ED stream stations with highest-resolution WebM video and .ogg audio mode.
- **Updates Journal** (https://yozora.moe/updates): Release notes, edge architecture posts, and RSS syndication.`,

  "/airing": `# Yozora Live Airing Radar — Tokyo JST Broadcast Countdowns

Track upcoming anime episodes synchronized directly with Japanese television schedules (UTC+9) and converted cleanly to your local timezone.

## Calendar Subscriptions
- Global Upcoming Broadcasts: https://yozora.moe/airing.ics
- Personal Watching Feed (public profiles): https://yozora.moe/u/[handle]/airing.ics`,

  "/seasonal": `# Yozora Seasonal Anime Chart

Explore the current seasonal anime lineup and past seasonal archives formatted with genres, studios, scores, formats, and instant watchlist saving.`,

  "/radio": `# Yozora Theme Radio — Continuous OP & ED Stream Stations

Stream creditless anime opening and ending themes continuously across four stations:
- **Seasonal Hits** — Current season broadcasts
- **Trending Now** — Top trending series
- **Top Classics** — Highest-rated all-time soundtracks
- **My Library** — Personalized queue built from your tracked anime

Features automatic highest-resolution selection, low-bandwidth Opus .ogg audio mode, shuffle, OP/ED filtering, and OS Media Session controls.`,
}

export function catalogGuidePaths() {
  return Object.entries(ROUTE_MARKDOWN).map(([path, doc]) => ({
    params: { guide: path.slice(1) || "home" },
    props: { markdown: `${doc}\n${BASE_FOOTER}\n` },
  }))
}
