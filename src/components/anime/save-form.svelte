<script lang="ts">
  import { untrack } from "svelte"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    CheckIcon,
    Delete02Icon,
    FavouriteIcon,
    Loading03Icon,
    MinusSignIcon,
    PlusSignIcon,
    StarIcon,
  } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import EpisodeGrid from "@/components/anime/episode-grid.svelte"
  import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
  } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import { Textarea } from "@/lib/components/ui/textarea"
  import { cn } from "@/lib/utils"
  import type { AnimeEntry } from "@/lib/db/schema"
  import type { SaveableAnime } from "@/lib/types/saveable-anime"

  let {
    anime,
    existingEntry,
    onChanged,
    onClose,
  }: {
    anime: SaveableAnime
    existingEntry: AnimeEntry | null
    onChanged?: () => void
    onClose: () => void
  } = $props()

  type LibraryStatus =
    "watching" | "completed" | "planning" | "paused" | "dropped" | "rewatching"

  type FormState = {
    status: LibraryStatus
    progress: number
    score: number | ""
    notes: string
    favorite: boolean
  }

  const statusOptions: Array<{
    value: LibraryStatus
    label: string
    dotClass: string
    activeClass: string
  }> = [
    {
      value: "watching",
      label: "Watching",
      dotClass: "bg-emerald-500",
      activeClass:
        "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      value: "completed",
      label: "Completed",
      dotClass: "bg-blue-500",
      activeClass:
        "border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400",
    },
    {
      value: "planning",
      label: "Plan to Watch",
      dotClass: "bg-sky-500",
      activeClass:
        "border-sky-500/50 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      value: "paused",
      label: "Paused",
      dotClass: "bg-amber-500",
      activeClass:
        "border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
    {
      value: "dropped",
      label: "Dropped",
      dotClass: "bg-rose-500",
      activeClass:
        "border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
  ]

  const maxEpisodes = $derived(anime.episodes || 0)

  let showDeleteConfirm = $state(false)
  let isSaving = $state(false)
  let isDeleting = $state(false)
  let fieldErrors = $state<Record<string, string>>({})

  // Seeded once from the entry the dialog loaded; the parent keys this
  // component so a different entry gets a fresh form.
  let form = $state<FormState>(
    untrack(() => ({
      status: existingEntry?.status ?? "planning",
      progress: existingEntry?.progress || 0,
      score: existingEntry?.score ? existingEntry.score / 10 : "",
      notes: existingEntry?.notes || "",
      favorite: existingEntry?.favorite || false,
    }))
  )

  function validateForm(): boolean {
    const errors: Record<string, string> = {}
    if (form.progress < 0) {
      errors.progress = "Progress cannot be negative"
    } else if (maxEpisodes > 0 && form.progress > maxEpisodes) {
      errors.progress = `Progress cannot exceed ${maxEpisodes} episodes`
    }

    if (
      form.score !== "" &&
      (Number(form.score) < 0 || Number(form.score) > 10)
    ) {
      errors.score = "Rating must be between 0 and 10"
    }

    fieldErrors = errors
    return Object.keys(errors).length === 0
  }

  async function saveEntry() {
    isSaving = true
    try {
      const { error } = await actions.library.upsertEntry({
        anilistId: anime.id,
        status: form.status,
        progress: Number(form.progress) || 0,
        totalEpisodes: anime.episodes || null,
        score: form.score !== "" ? Math.round(Number(form.score) * 10) : null,
        notes: form.notes.trim() || null,
        favorite: form.favorite,
      })
      if (error) throw new Error(error.message)

      toast.success(existingEntry ? "Library Updated" : "Added to Library", {
        description: `"${anime.title}" has been saved to your ${form.status} list.`,
      })
      onChanged?.()
      onClose()
    } catch {
      toast.error("Failed to Save", {
        description: `Could not save "${anime.title}" to your library. Please try again.`,
      })
    } finally {
      isSaving = false
    }
  }

  async function deleteEntry() {
    isDeleting = true
    try {
      const { error } = await actions.library.deleteEntry({
        anilistId: anime.id,
      })
      if (error) throw new Error(error.message)

      toast.success("Removed from Library", {
        description: `"${anime.title}" was removed from your watchlist.`,
      })
      onChanged?.()
      onClose()
    } catch {
      toast.error("Failed to Remove", {
        description: `Could not remove "${anime.title}" from your library.`,
      })
    } finally {
      isDeleting = false
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (!validateForm()) return
    void saveEntry()
  }

  function handleProgressChange(newProgress: number) {
    const clamped =
      maxEpisodes > 0
        ? Math.min(maxEpisodes, Math.max(0, newProgress))
        : Math.max(0, newProgress)
    form.progress = clamped
    if (maxEpisodes > 0 && clamped === maxEpisodes) {
      form.status = "completed"
    }
    if (fieldErrors.progress) {
      fieldErrors = { ...fieldErrors, progress: "" }
    }
  }
</script>

<div class="flex flex-col gap-6">
  <div
    class="flex items-center justify-between gap-4 border-b border-border/60 pb-4"
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <img
        src={anime.coverMedium || anime.cover || ""}
        alt={anime.title}
        loading="lazy"
        decoding="async"
        class="h-18 w-13 shrink-0 rounded-xl border border-border/40 object-cover shadow-md"
      />
      <div class="flex min-w-0 flex-col">
        <h3
          class="line-clamp-2 text-base leading-tight font-bold text-foreground"
        >
          {anime.title}
        </h3>
        <div class="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          <span class="font-semibold text-primary">
            {anime.format || "Anime"}
          </span>
          {#if anime.year}<span>· {anime.year}</span>{/if}
          {#if maxEpisodes > 0}<span>· {maxEpisodes} eps</span>{/if}
        </div>
      </div>
    </div>

    <Button
      type="button"
      variant={form.favorite ? "rose" : "ghost"}
      size="sm"
      onclick={() => (form.favorite = !form.favorite)}
    >
      <HugeiconsIcon
        icon={FavouriteIcon}
        size={16}
        strokeWidth={2}
        class={cn(
          "transition-transform",
          form.favorite && "scale-110 fill-rose-500 text-rose-500"
        )}
      />
      <span class="hidden text-xs sm:inline">Favorite</span>
    </Button>
  </div>

  {#if showDeleteConfirm}
    <div
      class="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/10 p-4"
    >
      <div class="flex items-center gap-3 text-destructive">
        <HugeiconsIcon
          icon={Delete02Icon}
          size={20}
          strokeWidth={2}
          class="shrink-0"
        />
        <div>
          <p class="text-sm font-bold">Remove from library?</p>
          <p class="mt-0.5 text-xs text-muted-foreground">
            Your progress, rating, and notes for this anime will be deleted.
          </p>
        </div>
      </div>

      <div
        class="flex items-center justify-end gap-2 border-t border-destructive/15 pt-2"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onclick={() => (showDeleteConfirm = false)}
        >
          Keep in Library
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onclick={() => void deleteEntry()}
          disabled={isDeleting}
        >
          {#if isDeleting}
            <HugeiconsIcon
              icon={Loading03Icon}
              size={14}
              strokeWidth={2}
              class="animate-spin"
            />
          {/if}
          Yes, Remove
        </Button>
      </div>
    </div>
  {:else}
    <form onsubmit={handleSubmit} novalidate class="flex flex-col gap-5">
      <FieldGroup>
        <Field>
          <FieldLabel>Watch Status</FieldLabel>
          <div class="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {#each statusOptions as option (option.value)}
              {@const isSelected = form.status === option.value}
              <button
                type="button"
                onclick={() => (form.status = option.value)}
                class={cn(
                  "flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-start text-xs font-semibold transition-colors select-none",
                  isSelected
                    ? cn("shadow-xs ring-1 ring-primary/30", option.activeClass)
                    : "border-input bg-card/60 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                )}
              >
                <span
                  class={cn("size-2 shrink-0 rounded-full", option.dotClass)}
                ></span>
                <span class="flex-1 truncate">{option.label}</span>
                {#if isSelected}
                  <HugeiconsIcon
                    icon={CheckIcon}
                    size={14}
                    strokeWidth={2}
                    class="shrink-0 opacity-80"
                  />
                {/if}
              </button>
            {/each}
          </div>
        </Field>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <div class="flex items-center justify-between">
              <FieldLabel for="progress">Episode Progress</FieldLabel>
              {#if maxEpisodes > 0}
                <button
                  type="button"
                  onclick={() => handleProgressChange(maxEpisodes)}
                  class="cursor-pointer text-xs font-semibold text-primary hover:underline"
                >
                  Set to Max ({maxEpisodes})
                </button>
              {/if}
            </div>

            <div class="mt-1.5 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onclick={() => handleProgressChange(form.progress - 1)}
                disabled={form.progress <= 0}
                aria-label="Decrease episode progress"
              >
                <HugeiconsIcon icon={MinusSignIcon} size={16} strokeWidth={2} />
              </Button>

              <Input
                id="progress"
                type="number"
                min="0"
                max={maxEpisodes || 9999}
                value={form.progress}
                oninput={(event) =>
                  handleProgressChange(Number(event.currentTarget.value))}
                class="text-center"
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                onclick={() => handleProgressChange(form.progress + 1)}
                disabled={maxEpisodes > 0 && form.progress >= maxEpisodes}
                aria-label="Increase episode progress"
              >
                <HugeiconsIcon icon={PlusSignIcon} size={16} strokeWidth={2} />
              </Button>
            </div>
            {#if fieldErrors.progress}
              <FieldError>{fieldErrors.progress}</FieldError>
            {/if}
          </Field>

          <Field>
            <FieldLabel for="score">Rating Score (0–10)</FieldLabel>
            <div class="relative mt-1.5">
              <HugeiconsIcon
                icon={StarIcon}
                size={16}
                strokeWidth={2}
                class="pointer-events-none absolute top-2 left-3 z-10 fill-amber-500/30 text-amber-500"
              />
              <Input
                id="score"
                type="number"
                step="0.1"
                min="0"
                max="10"
                placeholder="e.g. 8.5"
                value={form.score}
                oninput={(event) => {
                  form.score =
                    event.currentTarget.value === ""
                      ? ""
                      : Number(event.currentTarget.value)
                  if (fieldErrors.score) {
                    fieldErrors = { ...fieldErrors, score: "" }
                  }
                }}
                class="pl-9"
              />
            </div>
            {#if fieldErrors.score}
              <FieldError>{fieldErrors.score}</FieldError>
            {/if}
          </Field>
        </div>

        {#if existingEntry}
          <!-- Per-episode rows hang off the library entry, so the grid only
               appears once the anime is tracked. -->
          <Field>
            <FieldLabel>Episodes Watched</FieldLabel>
            <div class="mt-1.5">
              <EpisodeGrid
                anilistId={anime.id}
                totalEpisodes={maxEpisodes}
                onProgressChange={handleProgressChange}
              />
            </div>
          </Field>
        {/if}

        <Field>
          <FieldLabel for="notes">Personal Notes & Thoughts</FieldLabel>
          <Textarea
            id="notes"
            placeholder="Favorite scenes, soundtrack notes, thoughts..."
            bind:value={form.notes}
            rows={2}
            class="mt-1.5 resize-none"
          />
        </Field>
      </FieldGroup>

      <div
        class="flex items-center justify-between border-t border-border/60 pt-3"
      >
        {#if existingEntry}
          <Button
            type="button"
            variant="destructive-outline"
            size="sm"
            onclick={() => (showDeleteConfirm = true)}
          >
            <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
            Remove
          </Button>
        {:else}
          <div></div>
        {/if}

        <div class="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onclick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={isSaving}>
            {#if isSaving}
              <HugeiconsIcon
                icon={Loading03Icon}
                size={14}
                strokeWidth={2}
                class="animate-spin"
              />
            {/if}
            {existingEntry ? "Save Changes" : "Add to Library"}
          </Button>
        </div>
      </div>
    </form>
  {/if}
</div>
