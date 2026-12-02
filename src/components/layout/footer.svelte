<script lang="ts">
  import { Link } from "@/lib/components/ui/link"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import BrandLogo from "./brand-logo.svelte"
  import ThemeSegmentedToggle from "./theme-segmented-toggle.svelte"

  const currentYear = new Date().getFullYear()
</script>

{#snippet discoverColumn()}
  <div>
    <h3 class="text-sm font-semibold text-foreground">Discover</h3>
    <ul class="mt-4 grid gap-3 text-sm/relaxed text-muted-foreground">
      <li><Link href="/" variant="underline">Trending Lineup</Link></li>
      <li>
        <Link href="/seasonal" variant="underline">Seasonal Releases</Link>
      </li>
      <li><Link href="/airing" variant="underline">Airing Countdown</Link></li>
      <li>
        <Link href="/search?sort=SCORE_DESC" variant="underline">
          Top Rated All-Time
        </Link>
      </li>
    </ul>
  </div>
{/snippet}

{#snippet soundtracksColumn()}
  <div>
    <h3 class="text-sm font-semibold text-foreground">Soundtracks</h3>
    <ul class="mt-4 grid gap-3 text-sm/relaxed text-muted-foreground">
      <li>
        <Link href="/about" variant="underline">Opening Themes (OP)</Link>
      </li>
      <li><Link href="/about" variant="underline">Ending Themes (ED)</Link></li>
      <li>
        <Link
          href="https://animethemes.moe"
          target="_blank"
          rel="noopener noreferrer"
          variant="underline"
        >
          AnimeThemes Vault
        </Link>
      </li>
      <li><Link href="/about" variant="underline">Audio Deck</Link></li>
    </ul>
  </div>
{/snippet}

{#snippet libraryColumn()}
  <div>
    <h3 class="text-sm font-semibold text-foreground">Library</h3>
    <ul class="mt-4 grid gap-3 text-sm/relaxed text-muted-foreground">
      <li><Link href="/library" variant="underline">My Library</Link></li>
      <li>
        <Link href="/settings/profile" variant="underline">
          Profile Settings
        </Link>
      </li>
    </ul>
  </div>
{/snippet}

{#snippet communityColumn()}
  <div>
    <h3 class="text-sm font-semibold text-foreground">Community</h3>
    <ul class="mt-4 grid gap-3 text-sm/relaxed text-muted-foreground">
      <li>
        <a
          href="https://github.com/shiinasaku/yozora"
          target="_blank"
          rel="noopener noreferrer"
          class="group inline-flex items-center gap-2.5 transition-colors hover:text-foreground hover:underline"
        >
          <BrandIcon
            name="github"
            class="size-4 text-muted-foreground transition-colors group-hover:text-foreground"
          />
          <span>GitHub</span>
        </a>
      </li>
      <li>
        <a
          href="https://discord.gg/qfdEPJ5hNR"
          target="_blank"
          rel="noopener noreferrer"
          class="group inline-flex items-center gap-2.5 transition-colors hover:text-foreground hover:underline"
        >
          <BrandIcon
            name="discord"
            class="size-4 text-muted-foreground transition-colors group-hover:text-discord"
          />
          <span>Discord</span>
        </a>
      </li>
      <li>
        <a
          href="https://x.com/yozoramoe"
          target="_blank"
          rel="noopener noreferrer"
          class="group inline-flex items-center gap-2.5 transition-colors hover:text-foreground hover:underline"
        >
          <BrandIcon
            name="x"
            class="size-4 text-muted-foreground transition-colors group-hover:text-foreground"
          />
          <span>X (Twitter)</span>
        </a>
      </li>
      <li>
        <a
          href="https://www.youtube.com/@SakuShiina"
          target="_blank"
          rel="noopener noreferrer"
          class="group inline-flex items-center gap-2.5 transition-colors hover:text-foreground hover:underline"
        >
          <BrandIcon
            name="youtube"
            class="size-4 text-muted-foreground transition-colors group-hover:text-youtube"
          />
          <span>YouTube</span>
        </a>
      </li>
    </ul>
  </div>
{/snippet}

<footer
  class="content-auto relative mt-20 w-full shrink-0 bg-card/60 text-sm/loose text-foreground"
>
  <div class="w-full border-t border-border/40">
    <div class="flex gap-6 p-6 md:hidden">
      <div class="flex flex-1 flex-col gap-10">
        {@render discoverColumn()}
        {@render libraryColumn()}
      </div>
      <div class="flex flex-1 flex-col gap-10">
        {@render soundtracksColumn()}
        {@render communityColumn()}
      </div>
    </div>

    <div
      class="mx-auto hidden w-full max-w-7xl grid-cols-4 justify-between md:grid"
    >
      <div class="border-x border-border/40 px-6 py-10">
        {@render discoverColumn()}
      </div>
      <div class="border-r border-border/40 px-6 py-10">
        {@render soundtracksColumn()}
      </div>
      <div class="border-r border-border/40 px-6 py-10">
        {@render libraryColumn()}
      </div>
      <div class="border-r border-border/40 px-6 py-10">
        {@render communityColumn()}
      </div>
    </div>
  </div>

  <div class="border-t border-border/40 px-6 py-8 pb-24 md:pb-8">
    <div
      class="mx-auto flex max-w-7xl flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
    >
      <div class="flex items-center gap-3">
        <span class="interactive-press">
          <Link href="/" variant="brand" aria-label="Yozora home">
            <BrandLogo class="size-8" />
            <span class="font-heading text-base font-bold tracking-tight">
              Yozora
            </span>
          </Link>
        </span>
        <ThemeSegmentedToggle />
      </div>
      <div
        class="flex flex-wrap items-center gap-4 text-sm text-muted-foreground"
      >
        <span>
          © {currentYear} Yozora · Free &amp; open source under the
          <a
            href="https://github.com/shiinasaku/yozora/blob/main/LICENSE"
            class="underline underline-offset-2 hover:text-foreground"
            rel="noopener noreferrer"
            target="_blank"
          >
            MIT License
          </a>.
        </span>
        <span class="hidden sm:inline">&middot;</span>
        <Link href="/about" variant="underline">About</Link>
        <span class="hidden sm:inline">&middot;</span>
        <a
          href="/pricing.md"
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors hover:text-foreground hover:underline"
        >
          Pricing &amp; FOSS
        </a>
        <span class="hidden sm:inline">&middot;</span>
        <a
          href="/llms.txt"
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors hover:text-foreground hover:underline"
        >
          llms.txt
        </a>
        <span class="hidden sm:inline">&middot;</span>
        <Link href="/privacy" variant="underline">Privacy Policy</Link>
        <span class="hidden sm:inline">&middot;</span>
        <Link href="/terms" variant="underline">Terms of Service</Link>
      </div>
    </div>
  </div>
</footer>
