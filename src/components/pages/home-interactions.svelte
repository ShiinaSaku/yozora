<script lang="ts">
  import SpotlightHero from "@/components/anime/spotlight-hero.svelte"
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
  let saveDialogPromise = $state.raw<Promise<
    typeof import("@/components/anime/save-dialog.svelte").default
  > | null>(null)

  function openSave(anime: SaveableAnime) {
    selectedAnime = anime
    saveDialogPromise ??= import("@/components/anime/save-dialog.svelte").then(
      (mod) => mod.default
    )
    saveOpen = true
  }

  function handleDocumentClick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest<HTMLElement>("[data-save-anime]")
    if (!button) return
    const anime = catalog.find(
      (item) => item.id === Number(button.dataset.saveAnime)
    )
    if (anime) openSave(anime)
  }
</script>

<svelte:document onclick={handleDocumentClick} />

{#if trending.length > 0}
  <!-- Cap the hero so the pagination stays glanceable; the trending grid
       below already covers the rest of the catalog. -->
  <SpotlightHero items={trending.slice(0, 8)} onSaveClick={openSave} />
{/if}

{#if saveDialogPromise}
  {#await saveDialogPromise then SaveDialog}
    <SaveDialog
      anime={selectedAnime}
      open={saveOpen}
      onOpenChange={(open) => (saveOpen = open)}
    />
  {/await}
{/if}
