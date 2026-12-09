<script lang="ts">
  import { Image01Icon } from "@hugeicons/core-free-icons"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import Image from "@/components/ui/image.svelte"
  import { Button, buttonVariants } from "@/lib/components/ui/button"
  import * as Dialog from "@/lib/components/ui/dialog"
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import type { Anime } from "@/lib/types/anime"
  import { formatAnimeCardMeta } from "@/lib/utils/display"
  import {
    createArtworkMarkdown,
    getCatalogArtwork,
    type ArtworkKind,
  } from "./markdown-artwork"

  let { onInsert }: { onInsert: (markdown: string) => boolean } = $props()
  const id = $props.id()
  const kinds = ["cover", "banner"] as const

  type Result = Pick<Anime, "id" | "title" | "year"> &
    ReturnType<typeof getCatalogArtwork>

  let open = $state(false)
  let query = $state("")
  let results = $state.raw<Result[]>([])
  let status = $state<"idle" | "loading" | "ready" | "error">("idle")
  let insertError = $state(false)

  $effect(() => {
    const term = query.trim()
    results = []
    if (!open || term.length < 2) {
      status = "idle"
      return
    }

    status = "loading"
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        // Public catalog request, without sending the settings session.
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(term)}`,
          {
            signal: controller.signal,
            credentials: "omit",
          }
        )
        if (!response.ok) throw new Error("Catalog search failed")
        const items: Anime[] = await response.json()
        if (controller.signal.aborted) return
        results = items
          .map((item) => ({
            id: item.id,
            title: item.title,
            year: item.year,
            ...getCatalogArtwork(item),
          }))
          .filter((item) => item.cover || item.banner)
        status = "ready"
      } catch {
        if (!controller.signal.aborted) status = "error"
      }
    }, 250)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  })

  function insert(title: string, kind: ArtworkKind, url: string) {
    if (!onInsert(createArtworkMarkdown(title, kind, url))) {
      insertError = true
      return
    }
    open = false
  }
</script>

<Dialog.Root bind:open onOpenChange={() => (insertError = false)}>
  <Dialog.Trigger
    type="button"
    class={buttonVariants({ variant: "outline", class: "min-h-11" })}
  >
    <HugeiconsIcon
      icon={Image01Icon}
      data-icon="inline-start"
      aria-hidden="true"
    />
    Catalog artwork
  </Dialog.Trigger>
  <Dialog.Content
    showCloseButton={false}
    class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
  >
    <Dialog.Header>
      <Dialog.Title>Catalog artwork</Dialog.Title>
      <Dialog.Description>
        Search Yozora and choose a cover or banner to insert as a Markdown
        image.
      </Dialog.Description>
    </Dialog.Header>

    <Field>
      <FieldLabel for={`${id}-artwork-search`}>Anime title</FieldLabel>
      <Input
        id={`${id}-artwork-search`}
        name={`${id}-artwork-search`}
        type="search"
        bind:value={query}
        autocomplete="off"
        maxlength={100}
        placeholder="Search anime…"
        class="min-h-11"
      />
    </Field>

    <p class="text-sm text-muted-foreground" role="status">
      {#if status === "idle"}
        Enter at least two characters to search.
      {:else if status === "loading"}
        Searching…
      {:else if status === "error"}
        Search is unavailable right now.
      {:else if !results.length}
        No matching artwork found.
      {:else}
        {results.length}
        {results.length === 1 ? "title" : "titles"} with artwork
      {/if}
    </p>

    {#if status === "ready" && results.length}
      <ul class="flex max-h-[40dvh] flex-col gap-3 overflow-y-auto p-1">
        {#each results as anime (anime.id)}
          <li class="flex min-w-0 flex-col gap-2 rounded-lg border p-2.5">
            <p class="font-medium wrap-anywhere">
              {anime.title}
              {#if formatAnimeCardMeta(anime.year)}
                <span class="text-muted-foreground">({anime.year})</span>
              {/if}
            </p>
            <div class="flex flex-wrap gap-2">
              {#each kinds as kind (kind)}
                {@const url = anime[kind]}
                {#if url}
                  <Button
                    type="button"
                    variant="outline"
                    class="h-auto min-h-11"
                    aria-label={`Insert ${kind} artwork for ${anime.title}`}
                    onclick={() => insert(anime.title, kind, url)}
                  >
                    <span class="h-8 w-10 overflow-hidden rounded-sm bg-muted">
                      <Image src={url} alt="" referrerpolicy="no-referrer" />
                    </span>
                    {kind === "cover" ? "Cover" : "Banner"}
                  </Button>
                {/if}
              {/each}
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if insertError}
      <p class="text-sm text-destructive" role="alert">
        This image would exceed the bio’s character limit. Shorten the bio or
        replace some text before inserting.
      </p>
    {/if}

    <Dialog.Footer>
      <Dialog.Close
        type="button"
        class={buttonVariants({ variant: "outline", class: "min-h-11" })}
      >
        Cancel
      </Dialog.Close>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
