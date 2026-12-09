<script lang="ts">
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import AnimeDetailCharacters from "@/components/anime/anime-detail-characters.svelte"
  import AnimeDetailHero from "@/components/anime/anime-detail-hero.svelte"
  import EpisodeCountdown from "@/components/anime/episode-countdown.svelte"
  import EpisodeJournal from "@/components/anime/episode-journal.svelte"
  import { getJournalThemes } from "@/lib/journal"
  import AnimeDetailSidebar from "@/components/anime/anime-detail-sidebar.svelte"
  import AnimeDetailTrailer from "@/components/anime/anime-detail-trailer.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import ThemePlayer from "@/components/anime/theme-player.svelte"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import TrailerDialog from "@/components/anime/trailer-dialog.svelte"
  import MarkdownRenderer from "@/components/ui/markdown-renderer.svelte"
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "@/lib/components/ui/accordion"
  import { getAnimeFaqItems } from "@/lib/seo/faq-items"
  import type { SaveableAnime } from "@/lib/types/saveable-anime"
  import type {
    Anime,
    AnimeDetailResponse,
    AnimeTheme,
  } from "@/lib/types/anime"

  let {
    initialNow,
    detail,
    themes,
    descriptionHtml,
  }: {
    initialNow: number
    detail: AnimeDetailResponse
    themes: AnimeTheme[]
    descriptionHtml: string
  } = $props()

  const { anime, characters, relations, recommendations, externalLinks } =
    $derived(detail)
  const faqs = $derived(getAnimeFaqItems(anime, themes, characters))

  let saveOpen = $state(false)
  let trailerOpen = $state(false)
  let selectedForSave = $state<SaveableAnime | null>(null)

  function openSave(target: Anime) {
    selectedForSave = target
    saveOpen = true
  }
</script>

<div class="flex flex-col gap-12 pb-20">
  <AnimeDetailHero
    {anime}
    onSaveClick={() => openSave(anime)}
    onTrailerClick={anime.trailer ? () => (trailerOpen = true) : undefined}
  />

  {#if anime.nextAiring}
    <div class="container mx-auto w-full max-w-7xl px-4 sm:px-6">
      <EpisodeCountdown airing={anime.nextAiring} {initialNow} />
    </div>
  {/if}

  <nav
    aria-label="On this anime page"
    class="container mx-auto -mb-6 flex w-full max-w-7xl flex-wrap gap-2 px-4 sm:px-6"
  >
    {#if characters.length > 0}
      <a
        class="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href="#characters"
      >
        Characters
      </a>
    {/if}
    <a
      class="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href="#information"
    >
      Information
    </a>
    <EpisodeJournal
      anilistId={anime.id}
      episodeCount={anime.episodes}
      themes={getJournalThemes(themes)}
      animeHref={getAnimeUrl(anime)}
    />
  </nav>

  <div
    class="container mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-3"
  >
    <div class="flex flex-col gap-10 lg:col-span-2">
      {#if descriptionHtml}
        <section class="flex flex-col gap-3">
          <h2 class="text-lg font-bold tracking-tight text-foreground">
            Synopsis
          </h2>
          <MarkdownRenderer html={descriptionHtml} />
        </section>
      {/if}

      {#if anime.trailer}
        <AnimeDetailTrailer
          trailer={anime.trailer}
          title={anime.title}
          cover={anime.coverExtraLarge || anime.coverLarge || anime.cover}
          onOpenCinema={() => (trailerOpen = true)}
        />
      {/if}

      {#if themes.length > 0}
        <ThemePlayer
          {themes}
          animeTitle={anime.title}
          animeCover={anime.coverMedium || anime.cover}
          animeCoverAvifSrcSet={anime.coverAvifSrcSet}
          animeCoverWebpSrcSet={anime.coverWebpSrcSet}
          animeArtwork={[
            anime.coverExtraLarge,
            anime.coverLarge,
            anime.coverMedium,
            anime.cover,
          ].filter((item): item is string => Boolean(item))}
          themesHref={`${getAnimeUrl(anime)}/themes`}
        />
      {/if}

      <AnimeDetailCharacters {characters} />

      {#if relations.length > 0}
        <section class="flex flex-col gap-4">
          <h2 class="text-lg font-bold tracking-tight text-foreground">
            Franchise & Relations
          </h2>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {#each relations.slice(0, 8) as relation (relation.id)}
              <AnimeCard anime={relation} onSaveClick={openSave} />
            {/each}
          </div>
        </section>
      {/if}

      {#if recommendations.length > 0}
        <section class="flex flex-col gap-4">
          <h2 class="text-lg font-bold tracking-tight text-foreground">
            Recommended Anime
          </h2>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {#each recommendations.slice(0, 8) as recommendation (recommendation.id)}
              <AnimeCard anime={recommendation} onSaveClick={openSave} />
            {/each}
          </div>
        </section>
      {/if}

      {#if faqs.length > 0}
        <section
          id="anime-faq-section"
          aria-labelledby="anime-faq-heading"
          class="flex flex-col gap-4"
        >
          <div class="flex flex-col gap-1">
            <h2
              id="anime-faq-heading"
              class="text-lg font-bold tracking-tight text-foreground"
            >
              Frequently Asked Questions
            </h2>
            <p class="text-xs text-muted-foreground">
              Key details on broadcast schedules, soundtrack themes, and voice
              actors for {anime.title}.
            </p>
          </div>

          <Accordion type="multiple" value={["anime-faq-0"]}>
            {#each faqs as faq, index (faq.question)}
              <AccordionItem value={`anime-faq-${index}`}>
                <AccordionTrigger>{faq.question}</AccordionTrigger>
                <AccordionContent>{faq.answer}</AccordionContent>
              </AccordionItem>
            {/each}
          </Accordion>
        </section>
      {/if}
    </div>

    <AnimeDetailSidebar {anime} {externalLinks} />
  </div>

  <SaveDialog
    anime={selectedForSave}
    open={saveOpen}
    onOpenChange={(open) => (saveOpen = open)}
  />

  <TrailerDialog
    trailer={anime.trailer}
    title={anime.title}
    cover={anime.coverExtraLarge || anime.coverLarge || anime.cover}
    open={trailerOpen}
    onOpenChange={(open) => (trailerOpen = open)}
  />
</div>
