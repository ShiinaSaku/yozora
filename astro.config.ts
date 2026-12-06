import { defineConfig, fontProviders } from "astro/config"
import { cacheCloudflare } from "@astrojs/cloudflare/cache"
import cloudflare from "@astrojs/cloudflare"
import { shadcn } from "@clerk/ui/themes"
import clerk from "@clerk/astro"
import svelte from "@astrojs/svelte"
import tailwindcss from "@tailwindcss/vite"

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
    // Passthrough keeps any astro:assets usage (e.g. a local illustration)
    // working without requiring the paid IMAGES binding.
    //
    // Remote art (AniList, MAL, YouTube thumbs) is deliberately rendered as a
    // plain <img> by src/components/ui/image.svelte and AnimeCard.astro: those
    // CDNs already serve pre-sized variants, and the passthrough endpoint
    // answers 404 whenever the upstream redirects, which is exactly what broke
    // the home page's airing radar. `image.domains` is intentionally absent so
    // that reintroducing a remote <Image> fails loudly at build time instead of
    // silently 404ing in production.
    imageService: "passthrough",
  }),
  integrations: [
    clerk({
      signInUrl: "/sign-in",
      signUpUrl: "/sign-up",
      appearance: { theme: shadcn },
    }),
    svelte(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  prefetch: {
    prefetchAll: true,
  },
  cache: {
    provider: cacheCloudflare(),
  },
  routeRules: {
    "/": { maxAge: 300, swr: 60 },
    "/seasonal": { maxAge: 1800, swr: 300 },
    // Public, on-demand pages with reusable responses.
    "/character/[id]": { maxAge: 604800, swr: 86400 },
    "/anime/[id]": { maxAge: 604800, swr: 86400 },
    "/airing": { maxAge: 120 },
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
