import { defineConfig, fontProviders } from "astro/config"
import { cacheCloudflare } from "@astrojs/cloudflare/cache"
import cloudflare from "@astrojs/cloudflare"
import svelte from "@astrojs/svelte"
import tailwindcss from "@tailwindcss/vite"
import icon from "astro-icon"

// Static-first: every page prerenders at build time and is served from
// Cloudflare's asset store without invoking the Worker. Pages that need
// request-time data opt out with `export const prerender = false`, and get
// their responses cached at the edge through the route rules below.
export default defineConfig({
  site: "https://yozora.moe",
  // Flat prerendered files (about.html) so Cloudflare's drop-trailing-slash
  // asset handling serves /about directly with canonical URLs kept slash-free.
  build: {
    format: "file",
  },
  session: false,
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Capriola",
      cssVariable: "--font-capriola",
      weights: [400],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Inter",
      cssVariable: "--font-inter",
      weights: ["100 900"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "JetBrains Mono",
      cssVariable: "--font-jetbrains-mono",
      weights: ["400 700"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Zen Maru Gothic",
      cssVariable: "--font-zen-maru",
      weights: [400],
      styles: ["normal"],
      subsets: ["japanese"],
      fallbacks: ["sans-serif"],
    },
  ],
  adapter: cloudflare({
    // Keep astro:assets usable without the IMAGES binding. Leave remote CDN
    // hosts unlisted so <Image> emits the original URL, bypassing the Worker
    // image endpoint. Catalog <picture> sources use CDN-provided variants.
    imageService: "passthrough",
  }),
  integrations: [
    icon({
      include: {
        hugeicons: [
          "add-01",
          "arrow-down-01",
          "arrow-left-01",
          "arrow-right-01",
          "calendar-03",
          "compass-01",
          "fire",
          "music-note-01",
          "radio",
          "refresh",
          "search-01",
          "star",
          "trophy",
          "wifi-off-01",
        ],
        lucide: ["external-link", "sparkles"],
        "simple-icons": [
          "anilist",
          "myanimelist",
          "discord",
          "github",
          "google",
          "x",
          "youtube",
        ],
      },
    }),
    svelte(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  prefetch: {
    defaultStrategy: "hover",
  },
  cache: {
    provider: cacheCloudflare(),
  },
  routeRules: {
    "/": { maxAge: 1800, swr: 600 },
    "/seasonal": { maxAge: 1800, swr: 300 },
    // Public, on-demand pages with reusable responses.
    "/character/[id]": { maxAge: 604800, swr: 86400 },
    "/anime/[id]": { maxAge: 604800, swr: 86400 },
    "/airing": { maxAge: 180, swr: 120 },
    "/airing/[zone]": { maxAge: 300, swr: 120 },
    "/airing.ics": { maxAge: 900, swr: 300 },
    "/seasonal/[slug]": { maxAge: 21600, swr: 3600 },
    "/anime/[id]/themes": { maxAge: 604800, swr: 86400 },
    "/search": { maxAge: 60 },
    // `/u/[handle]` is intentionally absent. A public profile is edited by its
    // owner (handle rename, privacy flip) and removed on account deletion, and
    // the hour of edge staleness this rule used to give meant a deleted profile
    // kept resolving and a rename answered at both the old and the new URL.
    // Little was gained: the expensive part — AniList artwork — is cached per
    // entity inside the AniList client already.
  },
})
