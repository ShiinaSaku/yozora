<script lang="ts">
  import SpotlightHero from "@/components/anime/spotlight-hero.svelte"
  import SaveDialog from "@/components/anime/save-dialog.svelte"
  import type { SaveableAnime } from "@/lib/types/saveable-anime"
  import type { Anime } from "@/lib/types/anime"

  let {
    trending,
    catalog,
  }: {
    trending: Anime[]
    catalog: SaveableAnime[]
  } = $props()

  let selectedAnime = $state<SaveableAnime | null>(null)
  let saveOpen = $state(false)

  function openSave(anime: SaveableAnime) {
    selectedAnime = anime
    saveOpen = true
  }

  // Astro-rendered cards dispatch plain clicks, so delegate from the document
  // instead of wiring every card island individually.
  $effect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      const button = event.target.closest<HTMLElement>("[data-save-anime]")
      if (!button) return
      const anime = catalog.find(
        (item) => item.id === Number(button.dataset.saveAnime)
      )
      if (anime) openSave(anime)
    }

    document.addEventListener("click", handleClick)
    return () => document.removeEventListener("click", handleClick)
  })
</script>

{#if trending.length > 0}
  {#if trending?.length}
    <!-- Cap the hero so the pagination stays glanceable; the trending grid
         below already covers the rest of the catalog. -->
    <SpotlightHero items={trending.slice(0, 8)} onSaveClick={openSave} />
  {/if}
{/if}

<SaveDialog
  anime={selectedAnime}
  open={saveOpen}
  onOpenChange={(open) => (saveOpen = open)}
/>
