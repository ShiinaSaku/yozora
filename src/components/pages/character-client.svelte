<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { FavouriteIcon } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import AnimeCard from "@/components/anime/anime-card.svelte"
  import MarkdownRenderer from "@/components/ui/markdown-renderer.svelte"
  import ShareButton from "@/lib/components/ui/share-button.svelte"
  import { Badge } from "@/lib/components/ui/badge"
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "@/lib/components/ui/accordion"
  import { getCharacterFaqItems } from "@/lib/seo/faq-items"
  import type { CharacterDetail } from "@/lib/types/anime"

  let {
    char,
    descriptionHtml,
  }: {
    char: CharacterDetail
    descriptionHtml: string
  } = $props()

  const faqs = $derived(getCharacterFaqItems(char))
</script>

<div
  class="container mx-auto flex max-w-7xl flex-col gap-10 px-4 py-10 sm:px-6"
>
  <div
    class="flex flex-col items-start gap-8 rounded-3xl border border-border/50 bg-card p-6 sm:p-8 md:flex-row"
  >
    <div
      class="relative h-80 w-56 shrink-0 overflow-hidden rounded-2xl border-2 border-border/60 bg-muted shadow-xl"
    >
      <Image
        src={char.image || "https://placehold.co/300x400"}
        alt={char.name.full}
        fill
        priority
        sizes="224px"
        variant="rounded"
      />
    </div>

    <div class="flex flex-1 flex-col items-start gap-4">
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          {#if char.gender}<Badge variant="bold">{char.gender}</Badge>{/if}
          {#if char.age}<Badge variant="outline">Age: {char.age}</Badge>{/if}
          {#if char.favourites}
            <Badge variant="rose">
              <HugeiconsIcon
                icon={FavouriteIcon}
                size={12}
                strokeWidth={2}
                class="fill-rose-500 text-rose-500"
              />
              {char.favourites.toLocaleString("en-US")} favorites
            </Badge>
          {/if}
        </div>
        <ShareButton
          title={`${char.name.full} - Anime Character`}
          text={`Check out ${char.name.full} on Yozora!`}
          url={`/character/${char.id}`}
          variant="outline"
          size="sm"
        />
      </div>

      <h1
        class="text-3xl font-black tracking-tight text-foreground sm:text-4xl md:text-5xl"
      >
        {char.name.full}
      </h1>

      {#if char.name.native}
        <p class="font-japanese text-lg font-medium text-muted-foreground">
          {char.name.native}
        </p>
      {/if}

      {#if descriptionHtml}
        <div class="max-w-3xl pt-2">
          <MarkdownRenderer html={descriptionHtml} />
        </div>
      {/if}
    </div>
  </div>

  {#if char.media.length > 0}
    <section class="flex flex-col gap-6">
      <h2 class="text-xl font-bold tracking-tight text-foreground">
        Featured Anime Roles ({char.media.length})
      </h2>
      <div
        class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
      >
        {#each char.media as anime (anime.id)}
          <AnimeCard {anime} />
        {/each}
      </div>
    </section>
  {/if}

  <section
    id="character-faq-section"
    aria-labelledby="character-faq-heading"
    class="flex flex-col gap-4"
  >
    <div class="flex flex-col gap-1">
      <h2
        id="character-faq-heading"
        class="text-xl font-bold tracking-tight text-foreground"
      >
        Frequently Asked Questions
      </h2>
      <p class="text-xs text-muted-foreground">
        Key details on roles, native names, and appearances for {char.name
          .full}.
      </p>
    </div>

    <Accordion type="multiple" value={["char-faq-0"]}>
      {#each faqs as faq, index (faq.question)}
        <AccordionItem value={`char-faq-${index}`}>
          <AccordionTrigger>{faq.question}</AccordionTrigger>
          <AccordionContent>{faq.answer}</AccordionContent>
        </AccordionItem>
      {/each}
    </Accordion>
  </section>
</div>
