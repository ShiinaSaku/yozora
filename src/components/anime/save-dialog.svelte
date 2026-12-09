<script lang="ts">
  import { createQuery } from "@tanstack/svelte-query"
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
  import { authStore, isLoadedStore, openSignIn } from "@/lib/auth-client"
  import { fetchEntry } from "@/lib/api"
  import { queryClient, queryKeys } from "@/lib/query/client"
  import SaveForm from "./save-form.svelte"
  import { cn } from "@/lib/utils"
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

  const entryQuery = createQuery(
    () => ({
      queryKey: queryKeys.entry(anime?.id ?? 0),
      queryFn: ({ signal }) => fetchEntry(anime!.id, signal),
      enabled: Boolean(open && signedIn && anime && anime.id > 0),
      staleTime: 5 * 60_000,
    }),
    () => queryClient
  )

  const entry = $derived(entryQuery.data ?? null)
  const loading = $derived(entryQuery.isPending)
</script>

{#if anime}
  <Dialog {open} {onOpenChange}>
    <DialogContent
      class={cn(
        "flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-2rem)] sm:max-w-lg [&>[data-slot=dialog-close]]:min-h-11 [&>[data-slot=dialog-close]]:min-w-11",
        (!$isLoadedStore || signedIn) && "h-[38rem] sm:h-[34rem]"
      )}
    >
      <DialogHeader class="sr-only">
        <DialogTitle>Track {anime.title} in Library</DialogTitle>
        <DialogDescription>
          Update watching status, score, and notes
        </DialogDescription>
      </DialogHeader>

      {#if !$isLoadedStore || (signedIn && loading)}
        <div
          class="flex min-h-0 flex-1 items-center justify-center p-6"
          role="status"
        >
          <HugeiconsIcon
            icon={Loading03Icon}
            size={32}
            strokeWidth={2}
            class="animate-spin text-primary"
            aria-hidden="true"
          />
          <span class="sr-only">Loading watchlist editor…</span>
        </div>
      {:else if !signedIn}
        <div
          class="flex min-h-0 flex-col items-center gap-4 overflow-y-auto px-4 py-12 text-center"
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
            <Button class="min-h-11" onclick={openSignIn}>Sign In</Button>
          </div>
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
