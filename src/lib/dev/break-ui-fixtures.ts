import type { PublicProfileData } from "@/lib/api"
import type { Anime, AnimeTheme } from "@/lib/types/anime"

export type BreakMode = "demo" | "worst" | "empty" | "one" | "huge"

export const BREAK_MODES: { value: BreakMode; label: string }[] = [
  { value: "demo", label: "Demo" },
  { value: "worst", label: "Worst case" },
  { value: "empty", label: "Empty" },
  { value: "one", label: "One" },
  { value: "huge", label: "1,000 rows" },
]

function makeAspectSvg(
  width: number,
  height: number,
  fill: string,
  label: string
) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${fill}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="32">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const PANORAMA_IMAGE = makeAspectSvg(4000, 200, "#3b2f63", "4000x200")
const TALL_IMAGE = makeAspectSvg(200, 4000, "#1f3a52", "200x4000")
const BROKEN_IMAGE = "https://cdn.example.test/broken-poster-404.avif"

const DEMO_ANIME: Anime[] = [
  {
    id: 154587,
    title: "Frieren: Beyond Journey's End",
    subtitle: "Sousou no Frieren",
    cover: "/favicon-512.png",
    coverLarge: "/favicon-512.png",
    coverExtraLarge: "/og-image.jpg",
    banner: "/og-image.jpg",
    accent: "#7c9cbf",
    score: 9.1,
    year: 2023,
    format: "TV",
    status: "FINISHED",
    episodes: 28,
    duration: 24,
    popularity: 420000,
    favourites: 38200,
    tags: ["Adventure", "Drama", "Fantasy"],
    description:
      "After a ten-year quest to defeat the Demon King, elven mage Frieren begins a new journey to understand humanity.",
    studios: ["Madhouse"],
    trailer: { id: "ZEkwCGJ3o7M", site: "youtube" },
  },
  {
    id: 113415,
    title: "Jujutsu Kaisen",
    cover: "/favicon-512.png",
    coverLarge: "/favicon-512.png",
    accent: "#d9534f",
    score: 8.6,
    year: 2020,
    format: "TV",
    episodes: 24,
    duration: 24,
    tags: ["Action", "Supernatural"],
    description:
      "A boy swallows a cursed talisman and joins Tokyo Jujutsu High.",
    studios: ["MAPPA"],
  },
  {
    id: 21519,
    title: "Your Name.",
    cover: "/favicon-512.png",
    accent: "#4a78c2",
    score: 8.9,
    year: 2016,
    format: "MOVIE",
    episodes: 1,
    duration: 106,
    tags: ["Romance", "Supernatural"],
    studios: ["CoMix Wave Films"],
  },
]

const WORST_ANIME: Anime[] = [
  {
    id: 990001,
    title:
      "My Gift Lvl 9999 Unlimited Gacha: Backstabbed in a Backwater Dungeon & Out for Revenge — Aleksandra Wiśniewska-Kowalczyk Edition (Season 2 Part 3: The Đặng Thị Ngọc Hân Chronicles)",
    subtitle:
      "https://example.com/anime/990001/extremely-long-unbreakable-slug-path?utm_source=worst_case_test_with_no_wrap_points",
    cover: BROKEN_IMAGE,
    coverLarge: BROKEN_IMAGE,
    coverExtraLarge: BROKEN_IMAGE,
    banner: PANORAMA_IMAGE,
    accent: "#f8fafc", // very light accent on light theme card contrast check
    score: 9.95,
    year: 2026,
    format: "Benachrichtigungseinstellungen",
    status: "RELEASING",
    episodes: 1284,
    duration: 145,
    tags: [
      "customer-feedback-from-enterprise-onboarding-very-long-tag-without-spaces",
      "Action",
      "Fantasy",
      "Slice of Life",
      "Drama",
      "Comedy",
      "Mystery",
      "Sci-Fi",
      "Psychological",
      "Romance",
      "Music",
      "Avant Garde",
    ],
    description:
      "<script>alert(1)</script> &amp; **bold** Đặng Thị Ngọc Hân — https://example.com/workspaces/yozora/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved " +
      "A".repeat(45) +
      " " +
      "Long narrative synopsis testing multi-line clamp behavior across 320px, 390px, and 1280px viewports when real catalog copy stretches past 500 characters without early paragraph breaks.",
    studios: [
      "Very Long Animation Studio Production Committee International LLC",
    ],
    trailer: { id: "dQw4w9WgXcQ", site: "youtube" },
  },
  {
    id: 990002,
    title: "نور الهدى عبد الرحمن — 葬送のフリーレン 🦊 &lt;script&gt;",
    cover: PANORAMA_IMAGE,
    coverLarge: PANORAMA_IMAGE,
    accent: "#111111",
    score: 0.1 + 0.2,
    year: 0,
    format: "UNKNOWN_FORMAT_WITH_VERY_LONG_ENUM_LABEL",
    episodes: 1,
    tags: [],
    description: "Line one\nLine two\nLine three",
  },
  {
    id: 990003,
    title: "J",
    cover: TALL_IMAGE,
    coverLarge: TALL_IMAGE,
    accent: "#7c3aed",
    score: 0,
    year: 1970,
    format: "OVA",
    episodes: undefined,
    tags: ["one", "two"],
  },
  {
    id: 990004,
    title: "Untitled   \n   With Newline &   Spaces",
    cover: "/favicon-512.png",
    accent: "#0ea5e9",
    score: 10.0,
    year: 2025,
    format: "SPECIAL",
    episodes: 1000000,
    tags: ["design", "frontend", "urgent"],
  },
]

const DEMO_THEMES: AnimeTheme[] = [
  {
    id: 1,
    type: "OP",
    sequence: 1,
    slug: "OP1",
    title: "Yusha",
    artists: ["YOASOBI"],
    entries: [
      {
        version: 1,
        episodes: "1-16",
        nsfw: false,
        spoiler: false,
        video: {
          id: 101,
          link: "https://example.test/theme-op1.webm",
          resolution: 1080,
          size: 42_000_000,
          tags: "NC",
          nc: true,
          subbed: false,
          lyrics: false,
          source: "BD",
          audio: {
            link: "https://example.test/theme-op1.ogg",
            mimetype: "audio/ogg",
            size: 4_500_000,
          },
        },
      },
    ],
  },
  {
    id: 2,
    type: "ED",
    sequence: 1,
    slug: "ED1",
    title: "Anytime Anywhere",
    artists: ["milet"],
    entries: [
      {
        version: 1,
        episodes: "1-28",
        nsfw: false,
        spoiler: false,
        video: {
          id: 102,
          link: "https://example.test/theme-ed1.webm",
          resolution: 1080,
          size: 30_000_000,
          tags: null,
          nc: true,
          subbed: false,
          lyrics: false,
          source: "WEB",
        },
      },
    ],
  },
]

const WORST_THEMES: AnimeTheme[] = [
  {
    id: 901,
    type: "OP",
    sequence: 99,
    slug: "OP99",
    title:
      "Extremely Long Opening Theme Title Featuring Aleksandra Wiśniewska-Kowalczyk &amp; <script> Đặng Thị Ngọc Hân — Paramètres de confidentialité et de sécurité (Ver. 4 Remix)",
    artists: [
      "YOASOBI",
      "milet",
      "VeryLongUnbreakableArtistCollaborationIdentifierWithoutSpacesExampleDotCom",
    ],
    entries: [
      {
        version: 12,
        episodes: "1, 2, 5-12, 14-99, 100-",
        nsfw: false,
        spoiler: false,
        video: {
          id: 9011,
          link: "https://media.example.test/unavailable-stream-404.webm",
          resolution: 2160,
          size: 128_000_000,
          tags: "NC,BD",
          nc: true,
          subbed: false,
          lyrics: false,
          source: "BD",
          audio: {
            link: "https://media.example.test/unavailable-audio-404.ogg",
            mimetype: "audio/ogg",
            size: 5_000_000,
          },
        },
      },
    ],
  },
  {
    id: 902,
    type: "ED",
    sequence: 1,
    slug: "ED1",
    title: "",
    artists: [],
    entries: [
      {
        version: 1,
        episodes: "",
        nsfw: false,
        spoiler: false,
      },
    ],
  },
  {
    id: 903,
    type: "IN",
    sequence: 1284,
    slug: "IN1284",
    title: "نور الهدى عبد الرحمن · 🦊 Short",
    artists: ["J"],
    entries: [
      {
        version: 1,
        episodes: "1-",
        nsfw: false,
        spoiler: false,
        video: {
          id: 9031,
          link: "https://media.example.test/insert.webm",
          resolution: null,
          size: null,
          tags: null,
          nc: false,
          subbed: true,
          lyrics: true,
          source: null,
        },
      },
    ],
  },
]

function buildHugeAnime(count: number): Anime[] {
  return Array.from({ length: count }, (_, i) => {
    const base = DEMO_ANIME[i % DEMO_ANIME.length]
    return {
      ...base,
      id: 500000 + i,
      title: `${base.title} #${i + 1}`,
      cover: i % 17 === 0 ? BROKEN_IMAGE : base.cover,
      coverLarge: i % 17 === 0 ? BROKEN_IMAGE : base.coverLarge,
    }
  })
}

export interface BreakFixtureBundle {
  spotlightItems: Anime[]
  cardItems: Anime[]
  profileData: PublicProfileData
  bioHtml: string
  themes: AnimeTheme[]
  themeAnimeTitle: string
}

export function getBreakFixture(mode: BreakMode): BreakFixtureBundle {
  if (mode === "empty") {
    return {
      spotlightItems: [],
      cardItems: [],
      profileData: {
        profile: {
          userId: "user_empty",
          handle: "emptyuser",
          displayName: "Empty Shelf User",
          avatarUrl: null,
          bannerUrl: null,
          bio: null,
          isPublic: true,
          anilistUsername: null,
          malUsername: null,
          pinnedAnimeIds: [],
          favoriteGenres: [],
          createdAt: new Date("2026-12-01T00:00:00Z"),
          updatedAt: new Date("2026-12-01T00:00:00Z"),
        },
        stats: {
          totalEntries: 0,
          totalEpisodes: 0,
          meanScore: null,
          daysWatched: 0,
          completedCount: 0,
          watchingCount: 0,
        },
        entries: [],
        anime: [],
        collections: [],
      },
      bioHtml: "",
      themes: [],
      themeAnimeTitle: "Empty Show",
    }
  }

  if (mode === "one") {
    const single = DEMO_ANIME[0]
    return {
      spotlightItems: [single],
      cardItems: [single],
      profileData: {
        profile: {
          userId: "user_one",
          handle: "j",
          displayName: "J",
          avatarUrl: null,
          bannerUrl: null,
          bio: "<p>Watching just 1 show.</p>",
          isPublic: true,
          anilistUsername: "j",
          malUsername: null,
          pinnedAnimeIds: [],
          favoriteGenres: ["Drama"],
          createdAt: new Date("2026-12-08T00:00:00Z"),
          updatedAt: new Date("2026-12-08T00:00:00Z"),
        },
        stats: {
          totalEntries: 1,
          totalEpisodes: 1,
          meanScore: 9.0,
          daysWatched: 0.1,
          completedCount: 1,
          watchingCount: 0,
        },
        entries: [
          {
            id: "entry-1",
            anilistId: single.id,
            status: "completed",
            progress: 1,
            totalEpisodes: 1,
            score: 90,
          },
        ],
        anime: [single],
        collections: [
          {
            id: "col-1",
            userId: "user_one",
            name: "Single",
            description: null,
            coverColor: null,
            private: false,
            anilistIds: [single.id],
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      },
      bioHtml: "<p>Watching just 1 show.</p>",
      themes: [DEMO_THEMES[0]],
      themeAnimeTitle: single.title,
    }
  }

  if (mode === "huge") {
    const hugeAnime = buildHugeAnime(1000)
    return {
      spotlightItems: hugeAnime.slice(0, 8),
      cardItems: hugeAnime.slice(0, 24),
      profileData: {
        profile: {
          userId: "user_huge",
          handle: "heavy_collector_1000",
          displayName: "Collector 1,000",
          avatarUrl: "/favicon-512.png",
          bannerUrl: "/og-image.jpg",
          bio: "<p>Stress-testing 1,000 anime entries across pagination and taste stats.</p>",
          isPublic: true,
          anilistUsername: "heavy",
          malUsername: "heavy",
          pinnedAnimeIds: [],
          favoriteGenres: ["Action", "Drama", "Fantasy", "Sci-Fi", "Mystery"],
          createdAt: new Date("2024-01-01T00:00:00Z"),
          updatedAt: new Date("2026-12-08T00:00:00Z"),
        },
        stats: {
          totalEntries: 1000,
          totalEpisodes: 24500,
          meanScore: 7.8,
          daysWatched: 408.3,
          completedCount: 720,
          watchingCount: 80,
        },
        entries: hugeAnime.map((a, idx) => ({
          id: `huge-${idx}`,
          anilistId: a.id,
          status:
            idx % 3 === 0
              ? "watching"
              : idx % 2 === 0
                ? "completed"
                : "planning",
          progress: idx % 25,
          totalEpisodes: a.episodes ?? 24,
          score: 70 + (idx % 30),
        })),
        anime: hugeAnime,
        collections: [],
      },
      bioHtml:
        "<p>Stress-testing 1,000 anime entries across pagination and taste stats.</p>",
      themes: DEMO_THEMES,
      themeAnimeTitle: "Collector Highlight",
    }
  }

  if (mode === "worst") {
    return {
      spotlightItems: WORST_ANIME,
      cardItems: WORST_ANIME,
      profileData: {
        profile: {
          userId: "user_worst",
          handle: "a_verylong_user_handle_limit30",
          displayName: "👩🏽‍💻 Đặng Thị Ngọc Hân Wiśniewska-Kowalczyk III!",
          avatarUrl: BROKEN_IMAGE,
          bannerUrl: PANORAMA_IMAGE,
          bio: "<p>Long unbreakable URL: https://example.com/users/bartholomew.fitzgerald/anime/collections/9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f?view=all&amp;sort=score</p><p>Raw tokens test: &lt;script&gt;alert(1)&lt;/script&gt; **not-markdown** نور الهدى عبد الرحمن</p>",
          isPublic: true,
          anilistUsername: "bartholomew_fitzgerald_northwind_holdings_50chars_",
          malUsername: "very_long_myanimelist_username_without_breaks_50ch",
          pinnedAnimeIds: [],
          favoriteGenres: [
            "customer-feedback-from-enterprise-onboarding",
            "Benachrichtigungseinstellungen",
            "Slice of Life",
            "Psychological",
            "Avant Garde",
            "Fantasy",
            "Romance",
            "Mystery",
            "Supernatural",
            "Sci-Fi",
          ],
          createdAt: new Date("1970-01-01T00:00:00Z"),
          updatedAt: new Date("2026-12-08T23:59:59Z"),
        },
        stats: {
          totalEntries: 1284,
          totalEpisodes: 1000000,
          meanScore: 0.30000000000000004,
          daysWatched: 1284.7,
          completedCount: 1,
          watchingCount: 142,
        },
        entries: WORST_ANIME.map((a, idx) => ({
          id: `worst-entry-${idx}`,
          anilistId: a.id,
          status:
            idx === 0 ? "rewatching" : idx === 1 ? "watching" : "completed",
          progress: 142,
          totalEpisodes: 100, // 142% overflow check
          score: 99,
        })),
        anime: WORST_ANIME,
        collections: [
          {
            id: "col-worst-1",
            userId: "user_worst",
            name: "UnbreakableCollectionNameWithSixtyCharactersMaximumLimitReached",
            description:
              "Q3 Board Deck — FINAL (revised) v12 [approved by legal].pdf · https://example.com/very/long/unbreakable/url/inside/collection/card",
            coverColor: null,
            private: false,
            anilistIds: WORST_ANIME.map((a) => a.id),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: "col-worst-2",
            userId: "user_worst",
            name: "Empty Collection With No Cover Artwork",
            description: null,
            coverColor: null,
            private: false,
            anilistIds: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      },
      bioHtml:
        "<p>Long unbreakable URL: https://example.com/users/bartholomew.fitzgerald/anime/collections/9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f?view=all&amp;sort=score</p><p>Escaped HTML test: &lt;script&gt;alert(1)&lt;/script&gt; · نور الهدى عبد الرحمن</p>",
      themes: WORST_THEMES,
      themeAnimeTitle: WORST_ANIME[0].title,
    }
  }

  // "demo"
  return {
    spotlightItems: DEMO_ANIME,
    cardItems: DEMO_ANIME,
    profileData: {
      profile: {
        userId: "user_demo",
        handle: "desu",
        displayName: "Saku Shiina",
        avatarUrl: "/favicon-512.png",
        bannerUrl: "/og-image.jpg",
        bio: "<p>Tracking seasonal broadcasts and creditless openings on Yozora.</p>",
        isPublic: true,
        anilistUsername: "shiina",
        malUsername: "shiina",
        pinnedAnimeIds: [],
        favoriteGenres: ["Drama", "Fantasy", "Slice of Life"],
        createdAt: new Date("2026-09-01T00:00:00Z"),
        updatedAt: new Date("2026-12-08T00:00:00Z"),
      },
      stats: {
        totalEntries: 3,
        totalEpisodes: 53,
        meanScore: 8.9,
        daysWatched: 0.9,
        completedCount: 2,
        watchingCount: 1,
      },
      entries: DEMO_ANIME.map((a, idx) => ({
        id: `demo-entry-${idx}`,
        anilistId: a.id,
        status: idx === 0 ? "watching" : "completed",
        progress: idx === 0 ? 12 : (a.episodes ?? 1),
        totalEpisodes: a.episodes ?? 1,
        score: 90,
      })),
      anime: DEMO_ANIME,
      collections: [
        {
          id: "col-demo",
          userId: "user_demo",
          name: "Seasonal Highlights",
          description: "Top picks worth rewatching.",
          coverColor: null,
          private: false,
          anilistIds: DEMO_ANIME.map((a) => a.id),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    },
    bioHtml:
      "<p>Tracking seasonal broadcasts and creditless openings on Yozora.</p>",
    themes: DEMO_THEMES,
    themeAnimeTitle: DEMO_ANIME[0].title,
  }
}
