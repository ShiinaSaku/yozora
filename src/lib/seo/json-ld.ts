import type {
  AiringScheduleItem,
  Anime,
  AnimeCharacter,
  AnimeTheme,
  CharacterDetail,
} from "@/lib/types/anime"
import { LICENSE_URL, SITE_URL } from "@/lib/seo/meta"
import { getAnimeFaqItems, getCharacterFaqItems } from "@/lib/seo/faq-items"
import { getAnimeUrl, getCharacterUrl } from "@/lib/utils/slug"

function animePageUrl(anime: { id: number; title?: string }) {
  return `${SITE_URL}${getAnimeUrl(anime)}`
}

/**
 * Serializes a JSON-LD payload for embedding in a <script type="application/ld+json">
 * tag. Escapes `<` so upstream text containing `</script>` or `<!--` cannot
 * terminate the script block and corrupt the page.
 */
export function stringifyJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}

/**
 * Strips HTML tags and excessive whitespace for clean SEO schema descriptions.
 */
function cleanText(text?: string): string {
  if (!text) return ""
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Generates Schema.org TVSeries or Movie JSON-LD structured data for Google Rich Results.
 */
export function generateAnimeJsonLd(
  anime: Anime,
  themes: AnimeTheme[] = [],
  characters: AnimeCharacter[] = []
) {
  const isMovie = anime.format === "MOVIE"
  const cleanDescription =
    cleanText(anime.description) ||
    `Watch, track, and listen to OSTs for ${anime.title} on Yozora.`
  const canonicalUrl = animePageUrl(anime)

  const schema: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": isMovie ? "Movie" : "TVSeries",
    "@id": `${canonicalUrl}#schema`,
    name: anime.title,
    alternateName: [
      anime.titles?.english,
      anime.titles?.romaji,
      anime.titles?.native,
      anime.subtitle,
    ].filter(Boolean),
    description: cleanDescription,
    image: anime.coverExtraLarge || anime.coverLarge || anime.cover,
    thumbnailUrl: anime.coverMedium || anime.cover,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    inLanguage: "en",
    isAccessibleForFree: true,
    countryOfOrigin: {
      "@type": "Country",
      name: "Japan",
    },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    sameAs: [
      `https://anilist.co/anime/${anime.id}`,
      anime.idMal ? `https://myanimelist.net/anime/${anime.idMal}` : undefined,
    ].filter(Boolean),
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "#anime-synopsis", "#airing-countdown"],
    },
    genre: anime.tags.length ? anime.tags : ["Animation", "Anime"],
    keywords: [
      anime.title,
      anime.titles?.english,
      anime.titles?.romaji,
      anime.titles?.native,
      anime.subtitle,
      ...anime.tags,
      ...(anime.studios || []).map((s) => `${s} anime`),
      "anime",
      "watch anime",
      "anime countdown",
      "broadcast schedule",
      "soundtracks",
      "themes",
      "episodes",
    ]
      .filter(Boolean)
      .join(", "),
    ...(themes.length > 0
      ? {
          potentialAction: {
            "@type": "ListenAction",
            target: `${canonicalUrl}#themes`,
          },
        }
      : {}),
  }

  if (anime.banner) {
    schema.thumbnailUrl = anime.banner
  }

  if (anime.year) {
    schema.datePublished = String(anime.year)
  }

  if (!isMovie && anime.episodes) {
    schema.numberOfEpisodes = anime.episodes
  }

  // Production Studios
  if (anime.studios?.length) {
    schema.productionCompany = anime.studios.map((name) => ({
      "@type": "Organization",
      name: name,
    }))
  }

  if (
    anime.trailer?.id &&
    (!anime.trailer.site || anime.trailer.site.toLowerCase() === "youtube")
  ) {
    const cleanTrailerId = anime.trailer.id.trim()
    const rawThumb = anime.trailer.thumbnail?.trim()
    const cleanThumb =
      rawThumb && !/\s/.test(rawThumb)
        ? rawThumb
        : `https://i.ytimg.com/vi/${encodeURIComponent(cleanTrailerId)}/hqdefault.jpg`
    if (cleanTrailerId) {
      schema.trailer = {
        "@type": "VideoObject",
        name: `${anime.title} Official Trailer`,
        description: `Official trailer for ${anime.title}`,
        thumbnailUrl: cleanThumb || anime.cover,
        // AniList provides no trailer upload date; the anime year is unrelated.
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(cleanTrailerId)}`,
      }
    }
  }

  // Characters & Voice Cast Roles (GEO & AEO)
  if (characters.length > 0) {
    schema.character = characters.slice(0, 10).map((c) => ({
      "@type": "Person",
      name: c.name,
      image: c.image,
    }))
    schema.actor = characters
      .filter((c) => c.voiceActor?.name)
      .slice(0, 8)
      .map((c) => ({
        "@type": "PerformanceRole",
        characterName: c.name,
        actor: {
          "@type": "Person",
          name: c.voiceActor!.name,
          image: c.voiceActor?.image,
        },
      }))
  }

  // Soundtracks / Themes
  if (themes.length > 0) {
    schema.soundtrack = {
      "@type": "MusicPlaylist",
      name: `${anime.title} Official Soundtracks & Themes`,
      numTracks: themes.length,
      track: themes.map((t) => ({
        "@type": "MusicRecording",
        name: t.title,
        byArtist: {
          "@type": "MusicGroup",
          name: t.artists.join(", ") || "Various Artists",
        },
      })),
    }
  }

  return schema
}

/**
 * Generates Schema.org Person JSON-LD for Anime Characters.
 */
export function generateCharacterJsonLd(char: CharacterDetail) {
  const canonicalUrl = `${SITE_URL}${getCharacterUrl({ id: char.id, name: { full: char.name.full } })}`
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${canonicalUrl}#schema`,
    name: char.name.full || "Anime Character",
    alternateName: [char.name.native, ...(char.name.alternative || [])].filter(
      Boolean
    ),
    description:
      cleanText(char.description) ||
      `Anime character profile for ${char.name.full || "Character"}.`,
    image: char.image,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    jobTitle: "Anime Character",
    sameAs: [`https://anilist.co/character/${char.id}`],
    performerIn: char.media.slice(0, 8).map((m) => ({
      "@type": m.format === "MOVIE" ? "Movie" : "TVSeries",
      name: m.title,
      url: animePageUrl(m),
    })),
    isPartOf: { "@id": `${SITE_URL}/#website` },
  }
}

/**
 * Extracts natural-language FAQ question/answer pairs for anime detail pages.
 * Used for both visible DOM rendering and JSON-LD FAQPage generation.
 */
/**
 * Generates Schema.org FAQPage JSON-LD for anime detail pages (AEO & GEO).
 * Powers Google AI Overviews, rich answer cards, and Perplexity factual citations.
 */
export function generateAnimeFaqJsonLd(
  anime: Anime,
  themes: AnimeTheme[] = [],
  characters: AnimeCharacter[] = []
) {
  const faqs = getAnimeFaqItems(anime, themes, characters)
  return generateFaqJsonLd(faqs)
}

/**
 * Generates Schema.org FAQPage JSON-LD for character profiles (AEO & GEO).
 */
export function generateCharacterFaqJsonLd(char: CharacterDetail) {
  const faqs = getCharacterFaqItems(char)
  return generateFaqJsonLd(faqs)
}

/**
 * Generates Yozora publisher identity and logo markup for search engines and LLMs.
 */
export function generateOrganizationJsonLd() {
  const logoUrl = `${SITE_URL}/favicon-512.png`

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Yozora",
    alternateName: [
      "Yozora Anime",
      "Yozora Platform",
      "Yozora moe",
      "yozora.moe",
      "Anime Yozora",
      "Yozora Database",
      "Yozora Radar",
      "夜空",
    ],
    url: SITE_URL,
    description:
      "Television broadcast scheduling radar, seasonal anime cour archives, creditless opening and ending theme playback, and synchronized library tracking for global audiences.",
    disambiguatingDescription:
      "Yozora (夜空) is an anime discovery and broadcast radar platform featuring live episode countdowns, seasonal cour charts, 1080p creditless anime music, and personal watchlist tracking.",
    knowsAbout: [
      "Anime",
      "Japanese Animation",
      "Seasonal Anime",
      "Anime Broadcast Schedules",
      "Episode Airing Countdowns",
      "Creditless Anime Themes",
      "Anime Soundtracks (OST)",
      "Anime Openings and Endings",
      "Voice Actors (Seiyuu)",
      "AniList",
      "MyAnimeList",
    ],
    sameAs: [
      "https://github.com/shiinasaku/yozora",
      "https://x.com/yozoramoe",
      "https://discord.gg/qfdEPJ5hNR",
      "https://www.youtube.com/@SakuShiina",
    ],
    logo: {
      "@type": "ImageObject",
      url: logoUrl,
      contentUrl: logoUrl,
      width: 512,
      height: 512,
      caption: "Yozora",
    },
    image: logoUrl,
  }
}
/**
 * Generates Schema.org WebSite JSON-LD with Sitelinks Searchbox action.
 */
export function generateWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: "Yozora",
    alternateName: [
      "Yozora Anime",
      "Yozora Database",
      "Yozora Radar",
      "Yozora moe",
      "yozora.moe",
      "Anime Yozora",
      "夜空",
    ],
    description:
      "Comprehensive anime broadcast scheduling, seasonal release archives, creditless theme playback, and synchronized personal watchlists.",
    inLanguage: "en",
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }
}

/**
 * Generates Schema.org FAQPage JSON-LD for AI search engines & rich snippets (GEO best practice).
 */
export function generateFaqJsonLd(
  faqs: { question: string; answer: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  }
}

/**
 * Generates Schema.org BreadcrumbList JSON-LD.
 */
export function generateBreadcrumbsJsonLd(
  items: { name: string; url: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith("http")
        ? item.url
        : `${SITE_URL}${item.url.startsWith("/") ? item.url : `/${item.url}`}`,
    })),
  }
}

/**
 * Generates Schema.org WebApplication JSON-LD for Answer Engines (AEO).
 */
export function generateSoftwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${SITE_URL}/#app`,
    name: "Yozora",
    alternateName: ["Yozora Anime", "夜空"],
    url: SITE_URL,
    description:
      "Real-time anime broadcast schedule radar, seasonal cour charts, and 1080p creditless theme player.",
    applicationCategory: "EntertainmentApplication",
    applicationSubCategory: "Anime Database & Airing Radar",
    operatingSystem: "All modern web browsers",
    browserRequirements: "Requires JavaScript and WebM/MP4 HTML5 video support",
    isAccessibleForFree: true,
    license: LICENSE_URL,
    downloadUrl: "https://github.com/shiinasaku/yozora",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    featureList: [
      "Episode countdowns synced to Japanese broadcast times (JST)",
      "Layered memory, Workers edge, and CDN caching",
      "1080p clean opening and ending music playback via AnimeThemes.moe",
      "Personal watchlist and episode progress synchronization",
      "Keyboard-driven command palette navigation",
    ],
    publisher: { "@id": `${SITE_URL}/#organization` },
  }
}

/**
 * Generates Schema.org ItemList JSON-LD for seasonal anime releases.
 */
export function generateSeasonalJsonLd(
  items: Anime[],
  year: number,
  season?: string
) {
  const seasonTitle = season
    ? `${season.charAt(0).toUpperCase() + season.slice(1).toLowerCase()} ${year}`
    : `Seasonal ${year}`
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}/seasonal#list`,
    name: `${seasonTitle} Anime Lineup`,
    description: `Current-season anime currently listed on Yozora for ${seasonTitle}.`,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 30).map((anime, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": anime.format === "MOVIE" ? "Movie" : "TVSeries",
        name: anime.title,
        url: animePageUrl(anime),
        image: anime.coverExtraLarge || anime.coverLarge || anime.cover,
      },
    })),
  }
}

/**
 * Generates Schema.org Dataset JSON-LD for Generative Engines (GEO).
 */
export function generateDatasetJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${SITE_URL}/#dataset`,
    name: "Yozora Anime Broadcast & Theme Music Archive",
    description:
      "Seasonal anime schedules, airing times, and creditless theme records on Yozora, sourced from AniList and AnimeThemes.",
    url: SITE_URL,
    license: LICENSE_URL,
    isAccessibleForFree: true,
    creator: { "@id": `${SITE_URL}/#organization` },
    keywords: [
      "anime",
      "broadcast schedule",
      "airing countdown",
      "soundtracks",
      "openings",
      "endings",
      "AniList",
      "AnimeThemes",
    ],
  }
}

/**
 * Generates Schema.org ItemList with BroadcastEvent items for Airing Radar (GEO & AEO).
 */
export function generateAiringScheduleJsonLd(items: AiringScheduleItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}/airing#schedule`,
    name: "Tokyo Anime Television Broadcast Timetable",
    description:
      "Real-time episode airing schedule and countdowns for active Japanese television broadcasts.",
    numberOfItems: items.length,
    itemListElement: items.slice(0, 30).map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "BroadcastEvent",
        name: `${item.media.title} Episode ${item.episode}`,
        startDate: new Date(item.airingAt * 1000).toISOString(),
        url: animePageUrl(item.media),
        workPresented: {
          "@type": "TVSeries",
          name: item.media.title,
          image: item.media.cover,
        },
      },
    })),
  }
}

/**
 * Generates Schema.org BlogPosting JSON-LD for Yozora Updates articles.
 */
export function generateBlogPostingJsonLd(post: {
  slug: string
  title: string
  description: string
  category: string
  pubDate: Date
  updatedDate?: Date
  authorName: string
}) {
  const url = `${SITE_URL}/updates/${post.slug}`
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    headline: post.title,
    description: post.description,
    articleSection: post.category,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    datePublished: post.pubDate.toISOString(),
    dateModified: (post.updatedDate ?? post.pubDate).toISOString(),
    author: {
      "@type": "Person",
      name: post.authorName,
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    inLanguage: "en",
    isAccessibleForFree: true,
    license: LICENSE_URL,
  }
}
