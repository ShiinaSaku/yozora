export const ABOUT_FAQS = [
  {
    question: "What is Yozora?",
    answer:
      "Yozora (夜空) is a 100% free, MIT open-source anime catalog, live Japanese broadcast radar, continuous creditless OP/ED theme radio, and personal watchlist tracker built without ads, paywalls, or tracking scripts.",
  },
  {
    question: "How does the Airing Radar and personal calendar sync work?",
    answer:
      "Airing times synchronize with Japan Standard Time (UTC+9) and convert cleanly to your local timezone. Visitors can subscribe to the global /airing.ics feed, while public profiles expose personalized /u/[handle]/airing.ics feeds filtered to active Watching titles.",
  },
  {
    question:
      "How does Yozora stay fast and resilient during upstream outages?",
    answer:
      "Catalog requests combine per-isolate single-flight memory caching, Cloudflare Workers edge caching, and CDN stale-while-revalidate rules backed by a Neon PostgreSQL catalog mirror. Posters and banners are pre-encoded into AVIF and WebP on Cloudflare R2.",
  },
  {
    question: "How does Theme Radio and highest-resolution playback work?",
    answer:
      "Yozora integrates with the AnimeThemes GraphQL archive on anime pages and /radio stations, automatically selecting the highest available resolution (such as 2160p, 1080p, or 720p, preferring creditless video) plus a compact Opus .ogg audio-only mode with OS Media Session controls.",
  },
  {
    question: "Can I import my watchlist from AniList or MyAnimeList?",
    answer:
      "Yes. Public AniList libraries sync in one click by entering your AniList username or profile URL in Library or Settings, and signed-in users can upload a MyAnimeList animelist.xml export. Yozora parses the XML on its server and merges matching entries without reducing existing episode progress.",
  },
  {
    question: "How does profile Taste Breakdown and comparison work?",
    answer:
      "Public profiles at /u/[handle] compute top genres, animation studios, and format breakdowns automatically, and support shareable ?compare=handle URLs displaying compatibility affinity percent, shared favorites, score splits, and recommendations.",
  },
  {
    question: "How does Yozora compare to AniList, MyAnimeList, and LiveChart?",
    answer:
      "Yozora unifies real-time JST countdowns, personal Watching .ics calendar feeds, continuous HD OP/ED Theme Radio, one-click AniList migration, and taste comparison in a single ad-free MIT open-source platform.",
  },
  {
    question: "Is Yozora completely free to use?",
    answer:
      "Yes. Yozora is 100% free and open source under the MIT License with zero ads, zero paywalled customization or stats tiers, and voluntary community support. Full details live at /pricing and /pricing.md.",
  },
  {
    question: "How can AI agents and search crawlers read Yozora cleanly?",
    answer:
      "Yozora explicitly welcomes AI search crawlers in /robots.txt, emits HTTP Link discovery headers, offers separate Markdown guides for core routes, and publishes /llms.txt, /llms-full.txt, /pricing.md, /rss.xml, and Google OKF bundles at /okf/index.md.",
  },
]
