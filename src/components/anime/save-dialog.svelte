<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Bookmark01Icon, Loading03Icon } from "@hugeicons/core-free-icons"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
  } from "@/lib/components/ui/dialog"
  import { Button } from "@/lib/components/ui/button"
  import { authStore, isLoadedStore, openSignIn } from "@/lib/clerk-client"
  import { fetchEntry } from "@/lib/api"
  import SaveForm from "./save-form.svelte"
  import type { AnimeEntry } from "@/lib/db/schema"
  import type { SaveableAnime } from "@/lib/types/saveable-anime"

  let {
    anime,
    open,
    onOpenChange,
    onChanged,
  }: {
    anime: SaveableAnime | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onChanged?: () => void
  } = $props()

  const signedIn = $derived(Boolean($authStore.userId))

  let entry = $state<AnimeEntry | null>(null)
  let loading = $state(true)

  $effect(() => {
    if (!open || !signedIn || !anime) return

    const controller = new AbortController()
    entry = null
    loading = true
    const animeId = anime.id

    fetchEntry(animeId, controller.signal)
      .then((result) => {
        entry = result ?? null
        loading = false
      })
      .catch(() => {
        entry = null
        loading = false
      })

    return () => controller.abort()
  })
</script>

{#if anime}
  <Dialog {open} {onOpenChange}>
    <DialogContent class="sm:max-w-lg">
      <DialogHeader class="sr-only">
        <DialogTitle>Track {anime.title} in Library</DialogTitle>
        <DialogDescription>
          Update watching status, score, and notes
        </DialogDescription>
      </DialogHeader>

      {#if !$isLoadedStore}
        <div class="flex items-center justify-center py-16">
          <HugeiconsIcon
            icon={Loading03Icon}
            size={32}
            strokeWidth={2}
            class="animate-spin text-primary"
          />
        </div>
      {:else if !signedIn}
        <div
          class="flex flex-col items-center justify-center gap-4 py-8 text-center"
        >
          <div
            class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"
          >
            <HugeiconsIcon icon={Bookmark01Icon} size={24} strokeWidth={2} />
          </div>
          <div class="flex flex-col gap-1">
            <p class="text-base font-bold text-foreground">
              Sign in to track anime
            </p>
            <p class="max-w-xs text-xs text-muted-foreground">
              Log in to Yozora to save your watchlist, record episode progress,
              and rate titles.
            </p>
          </div>
          <div class="interactive-press">
            <Button onclick={openSignIn}>Sign In</Button>
          </div>
        </div>
      {:else if loading}
        <div class="flex items-center justify-center py-16">
          <HugeiconsIcon
            icon={Loading03Icon}
            size={32}
            strokeWidth={2}
            class="animate-spin text-primary"
          />
        </div>
      {:else}
        {#key entry?.id || anime.id}
          <SaveForm
            {anime}
            existingEntry={entry}
            {onChanged}
            onClose={() => onOpenChange(false)}
          />
        {/key}
      {/if}
    </DialogContent>
  </Dialog>
{/if}
