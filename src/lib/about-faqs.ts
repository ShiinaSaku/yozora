export const ABOUT_FAQS = [
  {
    question: "What is Yozora?",
    answer:
      "Yozora (夜空) is a modern anime catalog, live broadcast radar, and soundtrack theme vault built for anime enthusiasts tracking seasonal television schedules and music archives.",
  },
  {
    question: "How does the Airing Radar track releases?",
    answer:
      "Airing times come from AniList and are shown as countdowns in Japan Standard Time (UTC+9).",
  },
  {
    question: "How does Yozora stay fast and reliable?",
    answer:
      "Catalog data comes from the AniList GraphQL API with automatic retries on rate limits, backed by a three-layer cache: per-isolate memory with single-flight deduplication, Cloudflare Workers edge caching, and CDN cache rules. Fail-open design means third-party downtime never interrupts the viewer.",
  },
  {
    question: "How are opening and ending themes sourced?",
    answer:
      "Themes and video sequences are provided through integration with the open AnimeThemes GraphQL archive, pairing creditless 1080p visual sequences with original artist credits and lossless audio playback.",
  },
  {
    question: "How does Yozora cache data for speed?",
    answer:
      "Yozora employs a two-tier caching architecture: L1 per-isolate in-memory LRU maps with single-flight deduplication to prevent stampedes, and L2 the Cloudflare Workers Cache API at the edge. All caching fails open so third-party downtime never interrupts the viewer.",
  },
  {
    question: "Is Yozora open source?",
    answer:
      "Yes. Yozora is open source and licensed under the MIT License. You can inspect the source code, contribute features, or deploy your own instance via GitHub.",
  },
  {
    question: "How does Yozora compare to AniList, MyAnimeList, and LiveChart?",
    answer:
      "Yozora combines Japanese broadcast countdowns, creditless opening and ending playback from AnimeThemes, and a personal watchlist in one ad-free site. Catalog data comes from AniList.",
  },
  {
    question: "Is Yozora completely free to use?",
    answer:
      "Yes. Yozora is 100% free and open-source under the MIT License with zero advertising, zero subscription paywalls, and no account requirements for exploring schedules and themes. See our pricing specification at /pricing.md.",
  },
  {
    question: "How can AI agents and researchers access Yozora data?",
    answer:
      "Yozora provides comprehensive machine-readable endpoints including quick LLM guidance at /llms.txt, full architectural schemas at /llms-full.txt, structured pricing at /pricing.md, and Google Open Knowledge Format bundles at /okf/index.md.",
  },
]
