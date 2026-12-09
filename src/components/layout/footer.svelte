<script lang="ts">
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import { Link } from "@/lib/components/ui/link"
  import { Separator } from "@/lib/components/ui/separator"
  import type { BrandIconName } from "@/lib/brand-icons"
  import BrandLogo from "./brand-logo.svelte"
  import ThemeSegmentedToggle from "./theme-segmented-toggle.svelte"

  const currentYear = new Date().getFullYear()

  type FooterNavLink = {
    label: string
    href: string
    external?: boolean
    icon?: BrandIconName
    iconClass?: string
  }

  const navGroups: { title: string; links: FooterNavLink[] }[] = [
    {
      title: "Discover",
      links: [
        { label: "Trending Lineup", href: "/" },
        { label: "Seasonal Releases", href: "/seasonal" },
        { label: "Airing Countdown", href: "/airing" },
        { label: "Catalog Search", href: "/search" },
      ],
    },
    {
      title: "Catalog",
      links: [
        { label: "Top Rated", href: "/search?sort=SCORE_DESC" },
        { label: "Updates", href: "/updates" },
        { label: "Brand assets", href: "/assets" },
        { label: "Calendar (.ics)", href: "/airing.ics" },
        {
          label: "AniList",
          href: "https://anilist.co",
          external: true,
          icon: "anilist",
          iconClass: "group-hover:text-anilist",
        },
        {
          label: "AnimeThemes",
          href: "https://animethemes.moe",
          external: true,
          icon: "animeThemes",
          iconClass: "group-hover:text-foreground",
        },
      ],
    },
    {
      title: "Library",
      links: [
        { label: "Community", href: "/community" },
        { label: "My Library", href: "/library" },
        { label: "Public Profile", href: "/u/me" },
        { label: "Profile Settings", href: "/settings/profile" },
      ],
    },
  ]

  const communityLinks = [
    {
      label: "GitHub",
      href: "https://github.com/shiinasaku/yozora",
      icon: "github",
      hoverClass: "group-hover:text-foreground",
    },
    {
      label: "Discord",
      href: "https://discord.gg/qfdEPJ5hNR",
      icon: "discord",
      hoverClass: "group-hover:text-discord",
    },
    {
      label: "X (Twitter)",
      href: "https://x.com/yozoramoe",
      icon: "x",
      hoverClass: "group-hover:text-foreground",
    },
    {
      label: "YouTube",
      href: "https://www.youtube.com/@SakuShiina",
      icon: "youtube",
      hoverClass: "group-hover:text-youtube",
    },
  ] as const
</script>

<footer
  class="content-auto relative mt-20 w-full shrink-0 border-t border-border/50 bg-card/40 text-sm text-foreground"
>
  <div class="mx-auto max-w-7xl px-4 sm:px-6">
    <div class="grid gap-10 py-12 lg:grid-cols-12 lg:gap-12 lg:py-14">
      <div class="flex flex-col items-start gap-4 lg:col-span-4">
        <span class="interactive-press">
          <Link href="/" variant="brand" aria-label="Yozora home">
            <BrandLogo class="size-8" />
            <span class="font-heading text-base font-bold tracking-tight">
              Yozora
            </span>
          </Link>
        </span>

        <p class="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Anime after dark. Catch the next broadcast, find the song from the
          credits, and keep a shelf of your favorites.
        </p>

        <div class="pt-1">
          <ThemeSegmentedToggle />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
        {#each navGroups as group (group.title)}
          <div class="flex flex-col gap-3.5">
            <h3
              class="text-xs font-semibold tracking-wider text-foreground/90 uppercase"
            >
              {group.title}
            </h3>
            <ul class="flex flex-col gap-2.5 text-sm text-muted-foreground">
              {#each group.links as item (item.href + item.label)}
                <li>
                  {#if item.external}
                    <Link
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="underline"
                      class="group gap-1.5"
                    >
                      {#if item.icon}
                        <BrandIcon
                          name={item.icon}
                          class="size-3.5 shrink-0 opacity-65 transition-opacity group-hover:opacity-100 {item.iconClass ??
                            ''}"
                        />
                      {/if}
                      <span>{item.label}</span>
                    </Link>
                  {:else}
                    <Link href={item.href} variant="underline">
                      {item.label}
                    </Link>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/each}

        <div class="flex flex-col gap-3.5">
          <h3
            class="text-xs font-semibold tracking-wider text-foreground/90 uppercase"
          >
            Community
          </h3>
          <ul class="flex flex-col gap-2.5 text-sm text-muted-foreground">
            {#each communityLinks as social (social.href)}
              <li>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="group inline-flex items-center gap-2 transition-colors hover:text-foreground hover:underline"
                >
                  <BrandIcon
                    name={social.icon}
                    class="size-4 text-muted-foreground transition-colors {social.hoverClass}"
                  />
                  <span>{social.label}</span>
                </a>
              </li>
            {/each}
          </ul>
        </div>
      </div>
    </div>

    <Separator class="bg-border/50" />

    <div
      class="flex flex-col items-start gap-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        © {currentYear} Yozora · Free &amp; open source under the
        <a
          href="https://github.com/shiinasaku/yozora/blob/main/LICENSE"
          class="underline underline-offset-2 transition-colors hover:text-foreground"
          rel="noopener noreferrer"
          target="_blank"
        >
          MIT License
        </a>.
      </p>

      <nav
        aria-label="Footer legal and info links"
        class="flex flex-wrap items-center gap-x-5 gap-y-2"
      >
        <Link href="/updates" variant="underline">Updates</Link>
        <Link href="/about" variant="underline">About</Link>
        <Link href="/pricing" variant="underline">Pricing &amp; FOSS</Link>
        <Link href="/privacy" variant="underline">Privacy Policy</Link>
        <Link href="/terms" variant="underline">Terms of Service</Link>
        <a
          href="/rss.xml"
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors hover:text-foreground hover:underline"
        >
          RSS
        </a>
        <a
          href="/llms.txt"
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors hover:text-foreground hover:underline"
        >
          llms.txt
        </a>
      </nav>
    </div>
  </div>
</footer>
