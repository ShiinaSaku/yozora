<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { createForm } from "@tanstack/svelte-form"
  import { createMutation } from "@tanstack/svelte-query"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { z } from "zod"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    CheckIcon,
    Delete02Icon,
    FavouriteIcon,
    MinusSignIcon,
    PlusSignIcon,
  } from "@hugeicons/core-free-icons"
  import EpisodeGrid from "@/components/anime/episode-grid.svelte"
  import { Button } from "@/lib/components/ui/button"
  import { FieldGroup } from "@/lib/components/ui/field"
  import * as Form from "@/lib/components/ui/form"
  import { Input } from "@/lib/components/ui/input"
  import { Textarea } from "@/lib/components/ui/textarea"
  import {
    patchEntryInLibraryCache,
    queryClient,
    queryKeys,
    removeEntryFromQueryCache,
  } from "@/lib/query/client"
  import { cn } from "@/lib/utils"
  import {
    formatRatingInput,
    isRatingScale,
    parseRatingInput,
    ratingScales,
    type RatingScale,
  } from "@/lib/utils/rating"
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

  type SaveFormValues = {
    status: LibraryStatus
    progress: number
    score: string
    notes: string
    favorite: boolean
    private: boolean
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

  const ratingPreferenceKey = "yozora-rating-scale"
  const formId = $props.id()
  const ratingScaleId = `${formId}-rating-scale`
  let ratingScale = $state<RatingScale>("ten")
  let progressEdited = $state(false)
  let statusEdited = $state(false)

  const maxEpisodes = $derived(anime.episodes || 0)

  const formSchema = $derived(
    z
      .object({
        status: z.enum([
          "watching",
          "completed",
          "planning",
          "paused",
          "dropped",
          "rewatching",
        ]),
        progress: z
          .number({ message: "Progress must be a number" })
          .min(0, "Progress cannot be negative"),
        score: z
          .string()
          .refine(
            (value) => parseRatingInput(value, ratingScale) !== undefined,
            {
              message: `Enter a rating from 0 to ${ratingScales[ratingScale].max} in increments of ${ratingScales[ratingScale].step}.`,
            }
          ),
        private: z.boolean(),
        notes: z.string(),
        favorite: z.boolean(),
      })
      .superRefine((values, ctx) => {
        if (
          (!existingEntry || progressEdited) &&
          maxEpisodes > 0 &&
          values.progress > maxEpisodes
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["progress"],
            message: `Progress cannot exceed ${maxEpisodes} episodes`,
          })
        }
      })
  )

  let showDeleteConfirm = $state(false)

  const saveMutation = createMutation(
    () => ({
      mutationFn: async (value: SaveFormValues) => {
        const parsedScore = parseRatingInput(value.score, ratingScale)
        if (parsedScore === undefined) throw new Error("Invalid rating")
        const { data, error } = await actions.library.upsertEntry({
          anilistId: anime.id,
          status: value.status,
          ...(!existingEntry || progressEdited
            ? { progress: value.progress }
            : {}),
          ...(value.private !== (existingEntry?.private ?? false)
            ? { private: value.private }
            : {}),
          totalEpisodes: anime.episodes || null,
          score: parsedScore,
          notes: value.notes.trim() || null,
          favorite: value.favorite,
        })
        if (error) throw new Error(error.message)
        return data
      },
      onSuccess: (saved, value) => {
        if (saved) {
          queryClient.setQueryData<AnimeEntry | null>(
            queryKeys.entry(anime.id),
            saved
          )
          patchEntryInLibraryCache(queryClient, saved)
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.library })
        void queryClient.invalidateQueries({ queryKey: ["episodes", anime.id] })
        void queryClient.invalidateQueries({
          queryKey: queryKeys.entry(anime.id),
        })
        toast.success(existingEntry ? "Library Updated" : "Added to Library", {
          description: `"${anime.title}" has been saved to your ${value.status} list.`,
        })
        onChanged?.()
        onClose()
      },
      onError: () => {
        toast.error("Failed to Save", {
          description: `Could not save "${anime.title}" to your library. Please try again.`,
        })
      },
    }),
    () => queryClient
  )

  const deleteMutation = createMutation(
    () => ({
      mutationFn: async () => {
        const { error } = await actions.library.deleteEntry({
          anilistId: anime.id,
        })
        if (error) throw new Error(error.message)
      },
      onSuccess: () => {
        removeEntryFromQueryCache(queryClient, anime.id)
        void queryClient.invalidateQueries({ queryKey: queryKeys.library })
        toast.success("Removed from Library", {
          description: `"${anime.title}" was removed from your watchlist.`,
        })
        onChanged?.()
        onClose()
      },
      onError: () => {
        toast.error("Failed to Remove", {
          description: `Could not remove "${anime.title}" from your library.`,
        })
      },
    }),
    () => queryClient
  )

  const form = createForm(() => ({
    defaultValues: untrack((): SaveFormValues => ({
      status: existingEntry?.status ?? "planning",
      progress: existingEntry?.progress || 0,
      score: formatRatingInput(existingEntry?.score, "ten"),
      private: existingEntry?.private ?? false,
      notes: existingEntry?.notes || "",
      favorite: existingEntry?.favorite || false,
    })),
    validators: {
      onSubmit: formSchema,
    },
    onSubmit: async ({ value }) => {
      if (
        queryClient.isMutating({ mutationKey: ["episode-progress", anime.id] })
      ) {
        toast.info("Wait for the episode update to finish, then save again.")
        return
      }
      await saveMutation.mutateAsync(value)
    },
  }))

  function setRatingScale(next: RatingScale) {
    const parsed = parseRatingInput(form.state.values.score, ratingScale)
    if (parsed === undefined) return
    ratingScale = next
    form.setFieldValue("score", formatRatingInput(parsed, next))
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem(ratingPreferenceKey)
      if (isRatingScale(saved) && saved !== ratingScale) setRatingScale(saved)
    } catch {
      // The selector still works if browser storage is blocked.
    }
  })

  function setClampedProgress(newProgress: number) {
    progressEdited = true
    const safe = Number.isFinite(newProgress) ? Math.trunc(newProgress) : 0
    const clamped =
      maxEpisodes > 0
        ? Math.min(maxEpisodes, Math.max(0, safe))
        : Math.max(0, safe)
    form.setFieldValue("progress", clamped)
    if (maxEpisodes > 0 && clamped === maxEpisodes) {
      form.setFieldValue("status", "completed")
    }
  }
</script>

<div class="flex min-h-0 min-w-0 flex-1 flex-col">
  <div
    class="flex shrink-0 items-center gap-2 border-b border-border/60 py-3 pr-15 pl-4 sm:pl-5"
  >
    <div class="flex min-w-0 flex-1 items-center gap-3">
      <img
        src={anime.coverMedium || anime.cover || ""}
        alt=""
        loading="lazy"
        decoding="async"
        class="h-12 w-9 shrink-0 rounded-md bg-muted object-cover"
      />
      <div class="flex min-w-0 flex-col">
        <h3
          class="line-clamp-2 text-sm leading-snug font-semibold wrap-anywhere text-foreground"
        >
          {anime.title}
        </h3>
        <div
          class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"
        >
          <span class="font-semibold text-primary">
            {anime.format || "Anime"}
          </span>
          {#if anime.year}<span>· {anime.year}</span>{/if}
          {#if maxEpisodes > 0}<span>· {maxEpisodes} eps</span>{/if}
        </div>
      </div>
    </div>

    <Form.Field of={form} name="favorite" class="w-auto shrink-0">
      {#snippet children(field)}
        <Button
          type="button"
          variant={field.state.value ? "rose" : "ghost"}
          size="icon-xl"
          aria-label="Favorite"
          aria-pressed={field.state.value}
          onclick={() => field.handleChange(!field.state.value)}
        >
          <HugeiconsIcon
            icon={FavouriteIcon}
            size={16}
            strokeWidth={2}
            class={cn(
              "transition-transform",
              field.state.value && "scale-110 fill-rose-500 text-rose-500"
            )}
          />
        </Button>
      {/snippet}
    </Form.Field>
  </div>

  {#if showDeleteConfirm}
    <div
      class="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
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

      <div class="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          class="min-h-11"
          onclick={() => (showDeleteConfirm = false)}
        >
          Keep in Library
        </Button>
        <Button
          type="button"
          variant="destructive"
          class="min-h-11"
          onclick={() => deleteMutation.mutate()}
          loading={deleteMutation.isPending}
        >
          Yes, Remove
        </Button>
      </div>
    </div>
  {:else}
    <form
      onsubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      novalidate
      class="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div
        class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5"
      >
        <FieldGroup class="gap-3">
          <Form.Fieldset of={form} name="status" class="min-w-0">
            {#snippet children(field)}
              <Form.Legend variant="label">Watch Status</Form.Legend>
              <div class="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {#each statusOptions as option (option.value)}
                  {@const isSelected = field.state.value === option.value}
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onclick={() => {
                      statusEdited = true
                      field.handleChange(option.value)
                    }}
                    class={cn(
                      "flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-start text-xs font-semibold transition-colors select-none sm:min-h-9",
                      isSelected
                        ? cn(
                            "shadow-xs ring-1 ring-primary/30",
                            option.activeClass
                          )
                        : "border-input bg-card/60 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                    )}
                  >
                    <span
                      class={cn(
                        "size-2 shrink-0 rounded-full",
                        option.dotClass
                      )}
                    ></span>
                    <span class="min-w-0 flex-1">{option.label}</span>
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
              <Form.FieldErrors />
            {/snippet}
          </Form.Fieldset>

          <div class="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <Form.Field of={form} name="progress">
              {#snippet children(field)}
                <Form.Control>
                  {#snippet children({ props })}
                    <div
                      class="flex flex-wrap items-baseline justify-between gap-x-2"
                    >
                      <Form.Label>Episode Progress</Form.Label>
                      {#if maxEpisodes > 0}
                        <button
                          type="button"
                          onclick={() => setClampedProgress(maxEpisodes)}
                          class="min-h-11 cursor-pointer text-xs font-semibold text-primary hover:underline sm:min-h-0"
                        >
                          Set to Max ({maxEpisodes})
                        </button>
                      {/if}
                    </div>

                    <div class="mt-1.5 flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xl"
                        onclick={() =>
                          setClampedProgress(field.state.value - 1)}
                        disabled={field.state.value <= 0}
                        aria-label="Decrease episode progress"
                      >
                        <HugeiconsIcon
                          icon={MinusSignIcon}
                          size={16}
                          strokeWidth={2}
                        />
                      </Button>

                      <Input
                        {...props}
                        type="number"
                        min="0"
                        max={maxEpisodes || 9999}
                        value={field.state.value}
                        oninput={(event) =>
                          setClampedProgress(Number(event.currentTarget.value))}
                        class="h-11 min-w-0 flex-1 text-center sm:h-9"
                      />

                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xl"
                        onclick={() =>
                          setClampedProgress(field.state.value + 1)}
                        disabled={maxEpisodes > 0 &&
                          field.state.value >= maxEpisodes}
                        aria-label="Increase episode progress"
                      >
                        <HugeiconsIcon
                          icon={PlusSignIcon}
                          size={16}
                          strokeWidth={2}
                        />
                      </Button>
                    </div>
                  {/snippet}
                </Form.Control>
                <Form.FieldErrors />
              {/snippet}
            </Form.Field>

            <Form.Field of={form} name="score">
              {#snippet children(field)}
                <Form.Control>
                  {#snippet children({ props })}
                    <Form.Label>Personal rating</Form.Label>
                    <div class="mt-1.5 flex min-w-0 flex-wrap gap-2">
                      <Input
                        {...props}
                        type="text"
                        inputmode={ratingScale === "hundred"
                          ? "numeric"
                          : "decimal"}
                        value={field.state.value}
                        oninput={(event) =>
                          field.handleChange(event.currentTarget.value)}
                        placeholder={ratingScales[ratingScale].example}
                        class="h-11 min-w-20 flex-1 sm:h-9"
                      />
                      <label for={ratingScaleId} class="sr-only">
                        Rating scale
                      </label>
                      <select
                        id={ratingScaleId}
                        name="ratingScale"
                        class="h-11 rounded-lg border border-input bg-background px-2.5 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-9"
                        value={ratingScale}
                        onchange={(event) => {
                          const next = event.currentTarget.value
                          if (
                            !isRatingScale(next) ||
                            parseRatingInput(field.state.value, ratingScale) ===
                              undefined
                          ) {
                            event.currentTarget.value = ratingScale
                            return
                          }
                          setRatingScale(next)
                          try {
                            localStorage.setItem(ratingPreferenceKey, next)
                          } catch {
                            /* Preferences are optional. */
                          }
                        }}
                      >
                        {#each Object.entries(ratingScales) as [key, scale] (key)}
                          <option value={key}>{scale.label}</option>
                        {/each}
                      </select>
                    </div>
                    <p class="mt-1 text-xs text-muted-foreground">
                      Leave blank for no rating.
                    </p>
                  {/snippet}
                </Form.Control>
                <Form.FieldErrors />
              {/snippet}
            </Form.Field>
          </div>

          <Form.Field of={form} name="private">
            {#snippet children(field)}
              <Form.Control>
                {#snippet children({ props })}
                  <label
                    class="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-medium"
                  >
                    <input
                      {...props}
                      type="checkbox"
                      checked={field.state.value}
                      onchange={(event) =>
                        field.handleChange(event.currentTarget.checked)}
                      class="size-4 accent-primary"
                    />
                    Hide this entry from my public profile
                  </label>
                {/snippet}
              </Form.Control>
            {/snippet}
          </Form.Field>

          <Form.Field of={form} name="notes">
            {#snippet children(field)}
              <Form.Control>
                {#snippet children({ props })}
                  <Form.Label>Notes</Form.Label>
                  <Textarea
                    {...props}
                    placeholder="Favorite scenes, soundtrack notes, thoughts..."
                    bind:value={() => field.state.value, field.handleChange}
                    rows={2}
                    class="mt-1.5 resize-none"
                  />
                {/snippet}
              </Form.Control>
              <Form.FieldErrors />
            {/snippet}
          </Form.Field>

          {#if existingEntry}
            <!-- Per-episode rows hang off the library entry, so the grid only
               appears once the anime is tracked. -->
            <div class="flex flex-col gap-2">
              <span class="text-sm leading-none font-medium">
                Episodes Watched
              </span>
              <EpisodeGrid
                anilistId={anime.id}
                totalEpisodes={maxEpisodes}
                onProgressChange={({ progress, status }) => {
                  progressEdited = false
                  form.setFieldValue("progress", progress)
                  if (!statusEdited) form.setFieldValue("status", status)
                  onChanged?.()
                }}
              />
            </div>
          {/if}
        </FieldGroup>
      </div>

      <div
        class="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border/60 px-4 py-3 sm:px-5"
      >
        {#if existingEntry}
          <Button
            type="button"
            variant="destructive-outline"
            size="icon-xl"
            class="mr-auto"
            aria-label="Remove from library"
            onclick={() => (showDeleteConfirm = true)}
          >
            <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
          </Button>
        {/if}

        <form.Subscribe
          selector={(state) => ({ isSubmitting: state.isSubmitting })}
        >
          {#snippet children(state)}
            {@const busy = state.isSubmitting || saveMutation.isPending}
            <div class="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                class="min-h-11 sm:min-h-9"
                onclick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" class="min-h-11 sm:min-h-9" loading={busy}>
                {existingEntry ? "Save Changes" : "Add to Library"}
              </Button>
            </div>
          {/snippet}
        </form.Subscribe>
      </div>
    </form>
  {/if}
</div>
