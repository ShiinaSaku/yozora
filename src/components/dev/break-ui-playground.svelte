<script lang="ts">
  import { untrack } from "svelte"
  import SpotlightHero from "@/components/anime/spotlight-hero.svelte"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import ThemePlayer from "@/components/anime/theme-player.svelte"
  import UserProfileClient from "@/components/pages/profile-client.svelte"
  import {
    BREAK_MODES,
    getBreakFixture,
    type BreakMode,
  } from "@/lib/dev/break-ui-fixtures"

  let {
    initialMode = "demo",
  }: {
    initialMode?: BreakMode
  } = $props()

  let mode = $state<BreakMode>(
    untrack(() =>
      BREAK_MODES.some((m) => m.value === initialMode) ? initialMode : "demo"
    )
  )

  const fixture = $derived(getBreakFixture(mode))

  function setMode(next: BreakMode) {
    mode = next
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.searchParams.set("data", next)
      window.history.replaceState({}, "", url.toString())
    }
  }
</script>

<div
  class="container mx-auto flex max-w-7xl flex-col gap-12 px-4 pt-6 pb-24 sm:px-6"
>
  <section class="flex flex-col gap-3">
    <h1 class="text-2xl font-bold tracking-tight">
      Break-UI Harness ({mode})
    </h1>
    <p class="text-sm text-muted-foreground">
      Dev-only worst-case fixture switch for SpotlightHero, AnimeCard,
      ThemePlayer / VideoPlayer, and ProfileClient.
    </p>
  </section>

  <section aria-label="SpotlightHero under test" class="flex flex-col gap-3">
    <h2
      class="text-sm font-semibold tracking-wider text-muted-foreground uppercase"
    >
      1. SpotlightHero ({fixture.spotlightItems.length} items)
    </h2>
    {#key mode}
      <SpotlightHero items={fixture.spotlightItems} onSaveClick={() => {}} />
    {/key}
  </section>

  <section aria-label="AnimeCard grid under test" class="flex flex-col gap-3">
    <h2
      class="text-sm font-semibold tracking-wider text-muted-foreground uppercase"
    >
      2. AnimeCard ({fixture.cardItems.length} cards)
    </h2>
    {#if fixture.cardItems.length === 0}
      <p
        class="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground"
      >
        0 cards in fixture.
      </p>
    {:else}
      <div
        class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
      >
        {#each fixture.cardItems as anime (anime.id)}
          <AnimeCard
            {anime}
            showProgress={mode === "worst"}
            progress={mode === "worst" ? 142 : 6}
            totalEpisodes={mode === "worst" ? 100 : anime.episodes}
            onSaveClick={() => {}}
          />
        {/each}
      </div>
    {/if}
  </section>

  <section
    aria-label="ThemePlayer and VideoPlayer under test"
    class="flex flex-col gap-3"
  >
    <h2
      class="text-sm font-semibold tracking-wider text-muted-foreground uppercase"
    >
      3. ThemePlayer &amp; ThemeVideoPlayer / VideoPlayer ({fixture.themes
        .length} tracks)
    </h2>
    {#key mode}
      <ThemePlayer
        themes={fixture.themes}
        animeTitle={fixture.themeAnimeTitle}
        animeCover="/favicon-512.png"
        themesHref="/themes"
      />
    {/key}
  </section>

  <section aria-label="ProfileClient under test" class="flex flex-col gap-3">
    <h2
      class="text-sm font-semibold tracking-wider text-muted-foreground uppercase"
    >
      4. UserProfileClient ({fixture.profileData.entries.length} entries)
    </h2>
    {#key mode}
      <UserProfileClient
        handle={fixture.profileData.profile.handle}
        initialData={fixture.profileData}
        bioHtml={fixture.bioHtml}
      />
    {/key}
  </section>
</div>

<!-- Dev-only segmented fixture control; never renders outside DEV. -->
<div
  class="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-zinc-300 bg-zinc-100/95 p-1 font-sans text-xs whitespace-nowrap shadow-lg backdrop-blur-sm"
  role="group"
  aria-label="Break-UI fixture selector"
>
  {#each BREAK_MODES as option (option.value)}
    <button
      type="button"
      onclick={() => setMode(option.value)}
      class={mode === option.value
        ? "cursor-pointer rounded-full bg-white px-3 py-1.5 font-semibold text-zinc-950 shadow-xs"
        : "cursor-pointer rounded-full px-3 py-1.5 font-medium text-zinc-600 hover:text-zinc-950"}
    >
      {option.label}
    </button>
  {/each}
</div>
