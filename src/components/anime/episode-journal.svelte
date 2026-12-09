<script lang="ts">
  import { toast } from "svelte-sonner"
  import { Button, buttonVariants } from "@/lib/components/ui/button"
  import * as Dialog from "@/lib/components/ui/dialog"
  import * as Field from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import { Textarea } from "@/lib/components/ui/textarea"
  import {
    MAX_JOURNAL_EPISODE,
    MAX_JOURNAL_NOTE,
    type JournalSummary,
    type JournalTheme,
  } from "@/lib/journal"
  import type { JournalMutation } from "@/lib/server/journal-input"

  let {
    anilistId,
    episodeCount,
    themes,
    animeHref,
  }: {
    anilistId: number
    episodeCount: number | null | undefined
    themes: JournalTheme[]
    animeHref: string
  } = $props()

  const uid = $props.id()
  const endpoint = $derived(`/api/journal/${anilistId}`)
  const maxEpisode = $derived(
    episodeCount && episodeCount > 0
      ? Math.min(episodeCount, MAX_JOURNAL_EPISODE)
      : MAX_JOURNAL_EPISODE
  )
  let summary = $state<JournalSummary | null>(null)
  let episode = $state<number | undefined>(1)
  const selected = $derived(
    episode !== undefined &&
      Number.isInteger(episode) &&
      episode >= 1 &&
      episode <= maxEpisode
      ? episode
      : null
  )
  const selectedEntry = $derived(
    summary?.episodes.find((item) => item.episode === selected)
  )
  const favorites = $derived(
    summary?.episodes.filter((item) => item.favorite) ?? []
  )
  const noted = $derived(summary?.episodes.filter((item) => item.hasNote) ?? [])
  let page = $state(0)
  let signedOut = $state(false)
  let busy = $state(false)
  let error = $state("")
  let openNote = $state<number | null>(null)
  let draft = $state("")
  let removing = $state<string | null>(null)
  let generation = 0

  const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })

  async function request(path = "", mutation?: JournalMutation) {
    const response = await fetch(
      `${endpoint}${path}`,
      mutation
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(mutation),
          }
        : { cache: "no-store" }
    )
    if (response.status === 401) return null
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(
        body?.error ?? "Could not load the journal. Please try again."
      )
    }
    return response
  }

  function requireSignIn() {
    summary = null
    hideNote()
    signedOut = true
  }

  async function load(nextPage = 0) {
    const current = generation
    busy = true
    error = ""
    try {
      const response = await request(`?page=${nextPage}`)
      const data: JournalSummary | null = response
        ? await response.json()
        : null
      if (current !== generation) return
      if (!data) return requireSignIn()
      summary = data
      page = nextPage
    } catch {
      if (current === generation)
        error = "Could not load the journal. Please try again."
    } finally {
      if (current === generation) busy = false
    }
  }

  function hideNote() {
    openNote = null
    draft = ""
  }

  function changeOpen(open: boolean) {
    generation += 1
    summary = null
    episode = 1
    hideNote()
    signedOut = false
    busy = false
    removing = null
    error = ""
    if (open) void load()
  }

  async function revealNote(forEpisode: number) {
    const current = generation
    busy = true
    error = ""
    try {
      const response = await request(`?episode=${forEpisode}`)
      const data: { note: string | null } | null = response
        ? await response.json()
        : null
      if (current !== generation) return
      if (!data) return requireSignIn()
      draft = data.note ?? ""
      openNote = forEpisode
    } catch {
      if (current === generation)
        error = "Could not open this note. Please try again."
    } finally {
      if (current === generation) busy = false
    }
  }

  async function save(mutation: JournalMutation, message: string) {
    if (busy) return
    const current = generation
    busy = true
    error = ""
    try {
      const response = await request("", mutation)
      if (current !== generation) return
      if (!response) return requireSignIn()
      toast.success(message)
      removing = null
      if (mutation.kind === "note") hideNote()
      await load(
        mutation.kind === "rewatch" || mutation.kind === "removeRewatch"
          ? 0
          : page
      )
    } catch (cause) {
      if (current === generation)
        error =
          cause instanceof Error
            ? cause.message
            : "Could not save. Please try again."
    } finally {
      if (current === generation) busy = false
    }
  }
</script>

<Dialog.Root onOpenChange={changeOpen}>
  <Dialog.Trigger
    class={buttonVariants({ variant: "outline", class: "min-h-11" })}
  >
    Private journal
  </Dialog.Trigger>
  <Dialog.Content
    class="grid max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-xl"
    showCloseButton={false}
  >
    <Dialog.Header>
      <Dialog.Title>Private journal</Dialog.Title>
      <Dialog.Description>
        Only you can see your notes, favorite episodes, rewatches, and theme
        bookmarks. Your library progress stays the same.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex min-w-0 flex-col gap-5 overflow-y-auto p-1">
      {#if error}<p role="alert" class="text-sm text-destructive">
          {error}
        </p>{/if}
      {#if signedOut}
        <div class="flex justify-start">
          <Button
            href={`/sign-in?redirect=${encodeURIComponent(animeHref)}`}
            class="min-h-11"
          >
            Sign in to use your journal
          </Button>
        </div>
      {:else if !summary}
        {#if busy}
          <p role="status" class="text-sm text-muted-foreground">
            Loading journal…
          </p>
        {:else}
          <div>
            <Button variant="outline" class="min-h-11" onclick={() => load()}>
              Try again
            </Button>
          </div>
        {/if}
      {:else}
        <section
          class="flex flex-col gap-3"
          aria-labelledby={`${uid}-episodes-title`}
        >
          <h3 class="font-semibold" id={`${uid}-episodes-title`}>Episodes</h3>
          <Field.FieldGroup class="gap-3">
            <Field.Field class="max-w-36" data-disabled={busy}>
              <Field.FieldLabel for={`${uid}-episode`}>
                Episode number
              </Field.FieldLabel>
              <Input
                id={`${uid}-episode`}
                name="journal-episode"
                type="number"
                class="min-h-11"
                min={1}
                max={maxEpisode}
                step={1}
                bind:value={episode}
                disabled={busy}
                oninput={hideNote}
              />
            </Field.Field>
          </Field.FieldGroup>
          {#if selected !== null}
            <div class="flex flex-wrap gap-2">
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy}
                onclick={() =>
                  openNote === selected ? hideNote() : revealNote(selected)}
              >
                {openNote === selected
                  ? "Hide note"
                  : selectedEntry?.hasNote
                    ? "Reveal note"
                    : "Write a note"}
              </Button>
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy}
                aria-pressed={selectedEntry?.favorite ?? false}
                onclick={() =>
                  save(
                    {
                      kind: "favorite",
                      episode: selected,
                      favorite: !selectedEntry?.favorite,
                    },
                    selectedEntry?.favorite
                      ? "Favorite removed."
                      : "Episode favorited."
                  )}
              >
                {selectedEntry?.favorite
                  ? "Remove favorite"
                  : "Favorite episode"}
              </Button>
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy}
                onclick={() =>
                  save(
                    { kind: "rewatch", episode: selected },
                    "Rewatch logged."
                  )}
              >
                Log rewatch
              </Button>
            </div>
            {#if openNote === selected}
              <form
                onsubmit={(event) => {
                  event.preventDefault()
                  void save(
                    { kind: "note", episode: selected, note: draft },
                    draft.trim() ? "Note saved and hidden." : "Note cleared."
                  )
                }}
              >
                <Field.FieldGroup class="gap-3">
                  <Field.Field data-disabled={busy}>
                    <Field.FieldLabel for={`${uid}-note`}>
                      Your note for episode {selected}
                    </Field.FieldLabel>
                    <Textarea
                      id={`${uid}-note`}
                      name="journal-note"
                      bind:value={draft}
                      maxlength={MAX_JOURNAL_NOTE}
                      disabled={busy}
                      autocomplete="off"
                      aria-describedby={`${uid}-note-help`}
                    />
                    <Field.FieldDescription id={`${uid}-note-help`}>
                      May contain spoilers. Save an empty note to clear it.
                    </Field.FieldDescription>
                  </Field.Field>
                  <div>
                    <Button class="min-h-11" type="submit" disabled={busy}>
                      Save note
                    </Button>
                  </div>
                </Field.FieldGroup>
              </form>
            {/if}
          {:else}
            <p class="text-sm text-muted-foreground">
              Enter an episode from 1 to {maxEpisode}.
            </p>
          {/if}
          <p class="text-sm wrap-anywhere text-muted-foreground">
            Favorites: {favorites.map((item) => item.episode).join(", ") ||
              "None yet"}
          </p>
          <p class="text-sm wrap-anywhere text-muted-foreground">
            Notes saved for: {noted.map((item) => item.episode).join(", ") ||
              "None yet"}
          </p>
        </section>

        <section
          class="flex flex-col gap-3"
          aria-labelledby={`${uid}-rewatches-title`}
        >
          <h3 class="font-semibold" id={`${uid}-rewatches-title`}>
            Rewatch history
          </h3>
          {#if summary.rewatches.length === 0}
            <p class="text-sm text-muted-foreground">
              No rewatches logged yet.
            </p>
          {:else}
            <ul class="flex flex-col gap-1">
              {#each summary.rewatches as rewatch (rewatch.id)}
                <li
                  class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                >
                  <span>
                    Episode {rewatch.episode} ·
                    <time datetime={rewatch.watchedAt}>
                      {dateFormat.format(new Date(rewatch.watchedAt))}
                    </time>
                  </span>
                  {#if removing === rewatch.id}
                    <div class="flex flex-wrap gap-2">
                      <Button
                        variant="destructive"
                        class="min-h-11"
                        disabled={busy}
                        onclick={() =>
                          save(
                            { kind: "removeRewatch", id: rewatch.id },
                            "Rewatch removed."
                          )}
                      >
                        Confirm removal
                      </Button>
                      <Button
                        variant="ghost"
                        class="min-h-11"
                        disabled={busy}
                        onclick={() => (removing = null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  {:else}
                    <Button
                      variant="ghost"
                      class="min-h-11"
                      disabled={busy}
                      aria-label={`Remove rewatch of episode ${rewatch.episode} logged ${dateFormat.format(new Date(rewatch.watchedAt))}`}
                      onclick={() => (removing = rewatch.id)}
                    >
                      Remove
                    </Button>
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}
          {#if page > 0 || summary.hasOlderRewatches}
            <div class="flex flex-wrap gap-2">
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy || page === 0}
                onclick={() => load(page - 1)}
              >
                Newer
              </Button>
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy || !summary.hasOlderRewatches}
                onclick={() => load(page + 1)}
              >
                Older
              </Button>
            </div>
          {/if}
        </section>

        <section
          class="flex flex-col gap-3"
          aria-labelledby={`${uid}-themes-title`}
        >
          <h3 class="font-semibold" id={`${uid}-themes-title`}>
            Opening & ending bookmarks
          </h3>
          {#if themes.length === 0}<p class="text-sm text-muted-foreground">
              No openings or endings available.
            </p>{/if}
          <div class="flex flex-wrap gap-2">
            {#each themes as theme (theme.id)}
              {@const bookmarked = summary.bookmarkedThemeIds.includes(
                theme.id
              )}
              <Button
                variant={bookmarked ? "secondary" : "outline"}
                class="min-h-11 min-w-11"
                disabled={busy}
                aria-pressed={bookmarked}
                aria-label={`Bookmark ${theme.label}`}
                onclick={() =>
                  save(
                    { kind: "bookmark", themeId: theme.id, saved: !bookmarked },
                    bookmarked ? "Theme bookmark removed." : "Theme bookmarked."
                  )}
              >
                {theme.label}{bookmarked ? " · Saved" : ""}
              </Button>
            {/each}
            {#each summary.bookmarkedThemeIds.filter((id) => !themes.some((theme) => theme.id === id)) as id (id)}
              <Button
                variant="outline"
                class="min-h-11"
                disabled={busy}
                onclick={() =>
                  save(
                    { kind: "bookmark", themeId: id, saved: false },
                    "Theme bookmark removed."
                  )}
              >
                Remove unavailable bookmark
              </Button>
            {/each}
          </div>
        </section>
      {/if}
    </div>
    <Dialog.Footer>
      <Dialog.Close
        class={buttonVariants({ variant: "outline", class: "min-h-11" })}
      >
        Close
      </Dialog.Close>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
