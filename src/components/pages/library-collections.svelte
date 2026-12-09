<script lang="ts">
  /**
   * Collection management for the library page.
   *
   * Kept out of `library-client.svelte` so that island stays a shelf renderer.
   * Collections are a *view over* the library: adding an anime that is not
   * tracked yet is rejected by the server, and this component only offers
   * entries that already exist.
   */
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    Delete02Icon,
    Layers01Icon,
    PencilEdit02Icon,
    Search01Icon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { Button } from "@/lib/components/ui/button"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
  } from "@/lib/components/ui/dialog"
  import { Field, FieldGroup, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import { Textarea } from "@/lib/components/ui/textarea"
  import { cn } from "@/lib/utils"
  import { getAnimeUrl } from "@/lib/utils/slug"
  import type { ShelfEntry } from "@/lib/api"
  import type { CollectionWithEntries } from "@/lib/server/collections"
  import type { Anime } from "@/lib/types/anime"

  let {
    collections,
    entries,
    anime,
    onChanged,
  }: {
    collections: CollectionWithEntries[]
    entries: ShelfEntry[]
    anime: Anime[]
    onChanged: () => void
  } = $props()

  const animeMap = $derived(new Map(anime.map((item) => [item.id, item])))

  let selectedId = $state<string | null>(null)
  const selected = $derived(
    collections.find((collection) => collection.id === selectedId) ?? null
  )

  // Create / edit dialog
  let editorOpen = $state(false)
  let editingId = $state<string | null>(null)
  let formName = $state("")
  let formDescription = $state("")
  let formPrivate = $state(false)
  let isSaving = $state(false)

  // Add-anime dialog
  let addOpen = $state(false)
  let addQuery = $state("")
  let isAdding = $state<number | null>(null)

  let deleteConfirmId = $state<string | null>(null)

  const selectedAnime = $derived(
    selected
      ? selected.anilistIds
          .map((id) => animeMap.get(id))
          .filter((item): item is Anime => Boolean(item))
      : []
  )

  const addable = $derived.by(() => {
    if (!selected) return []
    const inCollection = new Set(selected.anilistIds)
    const query = addQuery.trim().toLowerCase()
    return entries
      .filter((entry) => !inCollection.has(entry.anilistId))
      .map((entry) => animeMap.get(entry.anilistId))
      .filter((item): item is Anime => Boolean(item))
      .filter((item) =>
        query ? item.title.toLowerCase().includes(query) : true
      )
  })

  function openCreate() {
    editingId = null
    formName = ""
    formDescription = ""
    formPrivate = false
    editorOpen = true
  }

  function openEdit(collection: CollectionWithEntries) {
    editingId = collection.id
    formName = collection.name
    formDescription = collection.description ?? ""
    formPrivate = collection.private
    editorOpen = true
  }

  async function saveCollection() {
    const name = formName.trim()
    if (!name || isSaving) return

    isSaving = true
    try {
      if (editingId) {
        const { error } = await actions.collections.update({
          collectionId: editingId,
          name,
          description: formDescription.trim() || null,
          private: formPrivate,
        })
        if (error) throw new Error(error.message)
        toast.success("Collection updated")
      } else {
        const { error } = await actions.collections.create({
          name,
          description: formDescription.trim() || null,
          private: formPrivate,
        })
        if (error) throw new Error(error.message)
        toast.success("Collection created", {
          description: `"${name}" is ready for anime.`,
        })
      }
      editorOpen = false
      onChanged()
    } catch (error) {
      toast.error("Could not save collection", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    } finally {
      isSaving = false
    }
  }

  async function removeCollection(id: string) {
    try {
      const { error } = await actions.collections.remove({ collectionId: id })
      if (error) throw new Error(error.message)
      toast.success("Collection deleted")
      if (selectedId === id) selectedId = null
      deleteConfirmId = null
      onChanged()
    } catch (error) {
      toast.error("Could not delete collection", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    }
  }

  async function addAnimeToCollection(anilistId: number) {
    if (!selected || isAdding !== null) return
    isAdding = anilistId
    try {
      const { error } = await actions.collections.addEntry({
        collectionId: selected.id,
        anilistId,
      })
      if (error) throw new Error(error.message)
      onChanged()
    } catch (error) {
      toast.error("Could not add anime", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    } finally {
      isAdding = null
    }
  }

  async function removeAnimeFromCollection(anilistId: number) {
    if (!selected) return
    try {
      const { error } = await actions.collections.removeEntry({
        collectionId: selected.id,
        anilistId,
      })
      if (error) throw new Error(error.message)
      onChanged()
    } catch (error) {
      toast.error("Could not remove anime", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again.",
      })
    }
  }

  async function togglePrivate(collection: CollectionWithEntries) {
    try {
      const { error } = await actions.collections.update({
        collectionId: collection.id,
        private: !collection.private,
      })
      if (error) throw new Error(error.message)
      onChanged()
    } catch {
      toast.error("Could not change visibility")
    }
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 class="text-lg font-bold tracking-tight text-foreground">
        Collections
      </h2>
      <p class="text-xs text-muted-foreground">
        Group tracked anime into custom shelves — seasons, moods, rewatch piles.
      </p>
    </div>
    <Button onclick={openCreate} size="sm">
      <HugeiconsIcon
        icon={Add01Icon}
        size={14}
        strokeWidth={2}
        data-icon="inline-start"
        aria-hidden="true"
      />
      New collection
    </Button>
  </div>

  {#if collections.length === 0}
    <div
      class="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border/60 py-16 text-center"
    >
      <div
        class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"
      >
        <HugeiconsIcon icon={Layers01Icon} size={22} strokeWidth={2} />
      </div>
      <p class="text-sm font-semibold text-foreground">No collections yet</p>
      <p class="max-w-sm text-xs text-muted-foreground">
        Make one for the season you are following, or a shelf of comfort
        rewatches. They appear on your public profile unless marked private.
      </p>
    </div>
  {:else}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {#each collections as collection (collection.id)}
        {@const covers = collection.anilistIds
          .map((id) => animeMap.get(id))
          .filter((item): item is Anime => Boolean(item))
          .slice(0, 4)}

        <div
          class={cn(
            "flex flex-col gap-3 rounded-xl border p-4 transition-colors",
            selectedId === collection.id
              ? "border-primary/40 bg-primary/5"
              : "border-border/60 bg-card hover:border-border"
          )}
        >
          <button
            type="button"
            onclick={() =>
              (selectedId =
                selectedId === collection.id ? null : collection.id)}
            class="flex cursor-pointer items-start gap-3 text-left"
          >
            <div class="flex shrink-0 -space-x-2">
              {#each covers as cover (cover.id)}
                <img
                  src={cover.coverMedium ?? cover.cover}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  class="size-10 rounded-lg border border-border object-cover"
                />
              {/each}
              {#if covers.length === 0}
                <div
                  class="flex size-10 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground"
                >
                  <HugeiconsIcon
                    icon={Layers01Icon}
                    size={14}
                    strokeWidth={2}
                  />
                </div>
              {/if}
            </div>

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-foreground">
                {collection.name}
              </p>
              <p class="text-xs text-muted-foreground">
                {collection.anilistIds.length} anime
                {#if collection.private}· private{/if}
              </p>
            </div>
          </button>

          <div class="flex items-center justify-end gap-1">
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Rename ${collection.name}`}
              onclick={() => openEdit(collection)}
            >
              <HugeiconsIcon
                icon={PencilEdit02Icon}
                size={14}
                strokeWidth={2}
              />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`${collection.private ? "Make public" : "Make private"} ${collection.name}`}
              onclick={() => void togglePrivate(collection)}
            >
              <span class="text-[10px] font-bold tracking-wider uppercase">
                {collection.private ? "priv" : "pub"}
              </span>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Delete ${collection.name}`}
              onclick={() => (deleteConfirmId = collection.id)}
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
            </Button>
          </div>
        </div>
      {/each}
    </div>
  {/if}

  {#if selected}
    <div class="flex flex-col gap-4 rounded-xl border border-border/60 p-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-base font-bold text-foreground">{selected.name}</h3>
          {#if selected.description}
            <p class="mt-0.5 max-w-2xl text-xs text-muted-foreground">
              {selected.description}
            </p>
          {/if}
        </div>
        <Button size="sm" variant="outline" onclick={() => (addOpen = true)}>
          <HugeiconsIcon
            icon={Add01Icon}
            size={14}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Add anime
        </Button>
      </div>

      {#if selectedAnime.length === 0}
        <p class="py-8 text-center text-xs text-muted-foreground">
          Empty shelf. Add anime from your library.
        </p>
      {:else}
        <div
          class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8"
        >
          {#each selectedAnime as item (item.id)}
            <div class="group relative">
              <a
                href={getAnimeUrl(item)}
                class="block overflow-hidden rounded-lg border border-border/60"
              >
                <img
                  src={item.coverMedium ?? item.cover}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  class="aspect-[2/3] w-full object-cover"
                />
              </a>
              <button
                type="button"
                aria-label={`Remove ${item.title} from ${selected.name}`}
                onclick={() => void removeAnimeFromCollection(item.id)}
                class="absolute top-1 right-1 cursor-pointer rounded-md bg-background/85 p-1 text-destructive opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              >
                <HugeiconsIcon icon={Delete02Icon} size={12} strokeWidth={2} />
              </button>
              <p class="mt-1 truncate text-[11px] text-muted-foreground">
                {item.title}
              </p>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- Create / edit -->
<Dialog open={editorOpen} onOpenChange={(open) => (editorOpen = open)}>
  <DialogContent class="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>
        {editingId ? "Edit collection" : "New collection"}
      </DialogTitle>
      <DialogDescription>
        Collections are private unless you switch them to public.
      </DialogDescription>
    </DialogHeader>

    <FieldGroup>
      <Field>
        <FieldLabel for="collection-name">Name</FieldLabel>
        <Input
          id="collection-name"
          bind:value={formName}
          placeholder="Fall 2026 picks"
          maxlength={60}
        />
      </Field>

      <Field>
        <FieldLabel for="collection-description">Description</FieldLabel>
        <Textarea
          id="collection-description"
          bind:value={formDescription}
          placeholder="What ties these together?"
          rows={2}
          maxlength={500}
          class="resize-none"
        />
      </Field>

      <label class="flex cursor-pointer items-center gap-3 text-sm">
        <input
          id="collection-is-private"
          name="isPrivate"
          type="checkbox"
          bind:checked={formPrivate}
          class="size-4 cursor-pointer rounded accent-primary"
        />
        Keep this collection private
      </label>
    </FieldGroup>

    <div class="flex justify-end gap-2">
      <Button variant="ghost" onclick={() => (editorOpen = false)}>
        Cancel
      </Button>
      <Button
        onclick={() => void saveCollection()}
        disabled={!formName.trim() || isSaving}
      >
        {editingId ? "Save" : "Create"}
      </Button>
    </div>
  </DialogContent>
</Dialog>

<!-- Add anime -->
<Dialog open={addOpen} onOpenChange={(open) => (addOpen = open)}>
  <DialogContent class="sm:max-w-lg">
    <DialogHeader>
      <DialogTitle>Add to {selected?.name ?? "collection"}</DialogTitle>
      <DialogDescription>
        Only anime already in your library can be added.
      </DialogDescription>
    </DialogHeader>

    <div class="relative">
      <HugeiconsIcon
        icon={Search01Icon}
        size={16}
        strokeWidth={2}
        class="pointer-events-none absolute top-2.5 left-3 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id="collection-filter-library"
        name="filterQuery"
        aria-label="Filter library"
        placeholder="Filter your library..."
        bind:value={addQuery}
        class="pl-9"
      />
    </div>

    <div class="max-h-80 overflow-y-auto">
      {#if addable.length === 0}
        <p class="py-10 text-center text-xs text-muted-foreground">
          Nothing left to add.
        </p>
      {:else}
        <ul class="flex flex-col gap-1">
          {#each addable as item (item.id)}
            <li>
              <button
                type="button"
                onclick={() => void addAnimeToCollection(item.id)}
                disabled={isAdding !== null}
                class="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-muted disabled:opacity-60"
              >
                <img
                  src={item.coverMedium ?? item.cover}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  class="h-12 w-8 rounded object-cover"
                />
                <span class="min-w-0 flex-1 truncate text-sm text-foreground">
                  {item.title}
                </span>
                <HugeiconsIcon
                  icon={Add01Icon}
                  size={14}
                  strokeWidth={2}
                  class="text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </DialogContent>
</Dialog>

<!-- Delete confirm -->
<Dialog
  open={deleteConfirmId !== null}
  onOpenChange={(open) => {
    if (!open) deleteConfirmId = null
  }}
>
  <DialogContent class="sm:max-w-sm">
    <DialogHeader>
      <DialogTitle>Delete this collection?</DialogTitle>
      <DialogDescription>
        The collection is removed. The anime stay in your library.
      </DialogDescription>
    </DialogHeader>
    <div class="flex justify-end gap-2">
      <Button variant="ghost" onclick={() => (deleteConfirmId = null)}>
        Cancel
      </Button>
      <Button
        variant="destructive"
        onclick={() =>
          deleteConfirmId && void removeCollection(deleteConfirmId)}
      >
        Delete
      </Button>
    </div>
  </DialogContent>
</Dialog>
