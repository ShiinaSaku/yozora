import type { BrandIconName } from "@/lib/brand-icons"
import { hostnameOf, matchPlatform } from "@/lib/platforms"

/**
 * Google's favicon service. Direct `/favicon.ico` probes miss a large share of
 * Japanese production sites (they often ship no icon file at all), while this
 * endpoint resolves the icon the site itself advertises. The image is probed
 * client-side only, so no request is made until the card is actually rendered.
 */
const FAVICON_SIZE = 64

function faviconServiceUrl(host: string): string {
  const target = encodeURIComponent(`http://${host}`)
  return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${target}&size=${FAVICON_SIZE}`
}

export type PlatformInfo = {
  name: string
  color?: string
  bgClass: string
  icon: BrandIconName | null
  /** Direct-origin favicon, used when there is no curated brand mark. */
  faviconUrl?: string
}

export function getPlatformInfo(site?: string, url?: string): PlatformInfo {
  const platform = matchPlatform(site, url)

  switch (platform) {
    case "Crunchyroll":
      return {
        name: "Crunchyroll",
        color: "#FF5E00",
        bgClass:
          "bg-[#FF5E00]/10 text-[#E65100] dark:bg-[#FF5E00]/20 dark:text-[#FF7A29]",
        icon: "crunchyroll",
      }
    case "Netflix":
      return {
        name: "Netflix",
        color: "#E50914",
        bgClass:
          "bg-[#E50914]/10 text-[#C10712] dark:bg-[#E50914]/20 dark:text-[#FF3842]",
        icon: "netflix",
      }
    case "HIDIVE":
      return {
        name: "HIDIVE",
        color: "#00AEEF",
        bgClass:
          "bg-[#00AEEF]/10 text-[#007EA8] dark:bg-[#00AEEF]/20 dark:text-[#38C6FF]",
        icon: null,
        faviconUrl: faviconServiceUrl("www.hidive.com"),
      }
    case "Hulu":
      return {
        name: "Hulu",
        color: "#1CE783",
        bgClass:
          "bg-[#1CE783]/15 text-[#0B964B] dark:bg-[#1CE783]/20 dark:text-[#1CE783]",
        icon: "hulu",
      }
    case "Prime Video":
      return {
        name: "Prime Video",
        color: "#00A8E1",
        bgClass:
          "bg-[#00A8E1]/10 text-[#007EA8] dark:bg-[#00A8E1]/20 dark:text-[#33BFFF]",
        icon: "primeVideo",
      }
    case "Disney+":
      return {
        name: "Disney+",
        color: "#0063E5",
        bgClass:
          "bg-[#0063E5]/10 text-[#004BB0] dark:bg-[#0063E5]/20 dark:text-[#60A5FA]",
        icon: "disneyPlus",
      }
    case "Max":
      return {
        name: "Max",
        color: "#6366F1",
        bgClass:
          "bg-[#6366F1]/10 text-[#4F46E5] dark:bg-[#6366F1]/20 dark:text-[#818CF8]",
        icon: "max",
      }
    case "YouTube":
      return {
        name: "YouTube",
        color: "#FF0000",
        bgClass:
          "bg-[#FF0000]/10 text-[#CC0000] dark:bg-[#FF0000]/20 dark:text-[#FF4D4D]",
        icon: "youtube",
      }
    case "Bilibili":
      return {
        name: "Bilibili",
        color: "#00AEEC",
        bgClass:
          "bg-[#00AEEC]/10 text-[#007EAC] dark:bg-[#00AEEC]/20 dark:text-[#38C8FF]",
        icon: "bilibili",
      }
    case "AniList":
      return {
        name: "AniList",
        color: "#02A9FF",
        bgClass:
          "bg-[#02A9FF]/10 text-[#007BBA] dark:bg-[#02A9FF]/20 dark:text-[#38BAFF]",
        icon: "anilist",
      }
    case "MyAnimeList":
      return {
        name: "MyAnimeList",
        color: "#2E51A2",
        bgClass:
          "bg-[#2E51A2]/10 text-[#1F3978] dark:bg-[#4A72D9]/20 dark:text-[#7C9DF0]",
        icon: "myAnimeList",
      }
    case "Anime-Planet":
      return {
        name: "Anime-Planet",
        color: "#E4002B",
        bgClass:
          "bg-[#E4002B]/10 text-[#B30022] dark:bg-[#E4002B]/20 dark:text-[#FF5C7A]",
        icon: null,
        faviconUrl: faviconServiceUrl("www.anime-planet.com"),
      }
    case "Kitsu":
      return {
        name: "Kitsu",
        color: "#F75239",
        bgClass:
          "bg-[#F75239]/10 text-[#C23A26] dark:bg-[#F75239]/20 dark:text-[#FF7A63]",
        icon: "kitsu",
      }
    case "AnimeThemes":
      return {
        name: "AnimeThemes",
        color: "#F43F5E",
        bgClass:
          "bg-[#F43F5E]/10 text-[#BE123C] dark:bg-[#F43F5E]/20 dark:text-[#FB7185]",
        icon: "animeThemes",
      }
    case "Twitter":
      return {
        name: "X (Twitter)",
        color: "currentColor",
        bgClass:
          "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
        icon: "x",
      }
    case "Bluesky":
      return {
        name: "Bluesky",
        color: "#0285FF",
        bgClass:
          "bg-[#0285FF]/10 text-[#0064C8] dark:bg-[#0285FF]/20 dark:text-[#57A7FF]",
        icon: "bluesky",
      }
    case "Threads":
      return {
        name: "Threads",
        color: "currentColor",
        bgClass:
          "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
        icon: "threads",
      }
    case "TikTok":
      return {
        name: "TikTok",
        color: "currentColor",
        bgClass:
          "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
        icon: "tiktok",
      }
    case "Instagram":
      return {
        name: "Instagram",
        color: "#E4405F",
        bgClass:
          "bg-[#E4405F]/10 text-[#B82B57] dark:bg-[#E4405F]/20 dark:text-[#FA7298]",
        icon: "instagram",
      }
    case "Spotify":
      return {
        name: "Spotify",
        color: "#1DB954",
        bgClass:
          "bg-[#1DB954]/10 text-[#137333] dark:bg-[#1DB954]/20 dark:text-[#1ED760]",
        icon: "spotify",
      }
    case "Discord":
      return {
        name: "Discord",
        color: "#5865F2",
        bgClass:
          "bg-[#5865F2]/10 text-[#404EED] dark:bg-[#5865F2]/20 dark:text-[#7983F5]",
        icon: "discord",
      }
    case "Reddit":
      return {
        name: "Reddit",
        color: "#FF4500",
        bgClass:
          "bg-[#FF4500]/10 text-[#C23A05] dark:bg-[#FF4500]/20 dark:text-[#FF6B33]",
        icon: "reddit",
      }
    case "Facebook":
      return {
        name: "Facebook",
        color: "#1877F2",
        bgClass:
          "bg-[#1877F2]/10 text-[#0B5BC4] dark:bg-[#1877F2]/20 dark:text-[#5C9BFF]",
        icon: "facebook",
      }
    case "LinkedIn":
      return {
        name: "LinkedIn",
        color: "#0A66C2",
        bgClass:
          "bg-[#0A66C2]/10 text-[#084C92] dark:bg-[#0A66C2]/20 dark:text-[#4A9BE8]",
        icon: "linkedin",
      }
    case "WhatsApp":
      return {
        name: "WhatsApp",
        color: "#25D366",
        bgClass:
          "bg-[#25D366]/10 text-[#128C4A] dark:bg-[#25D366]/20 dark:text-[#3CE07F]",
        icon: "whatsapp",
      }
    case "Telegram":
      return {
        name: "Telegram",
        color: "#2AABEE",
        bgClass:
          "bg-[#2AABEE]/10 text-[#1A7FAF] dark:bg-[#2AABEE]/20 dark:text-[#59C2F5]",
        icon: "telegram",
      }
    default: {
      const host = hostnameOf(url)
      return {
        name: site || "Official Link",
        bgClass: "bg-muted text-muted-foreground",
        icon: null,
        faviconUrl: host ? faviconServiceUrl(host) : undefined,
      }
    }
  }
}
