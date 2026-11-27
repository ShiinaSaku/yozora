<script lang="ts">
  import { untrack } from "svelte"
  import { SvelteMap } from "svelte/reactivity"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Search01Icon } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import {
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
  } from "@/lib/components/ui/field"
  import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
  } from "@/lib/components/ui/input-group"
  import type { Anime } from "@/lib/types/anime"

  let { initialQuery }: { initialQuery: string } = $props()

  let query = $state(untrack(() => initialQuery))
  let suggestions = $state<string[]>([])
  let status = $state("")
  const cache = new SvelteMap<string, string[]>()

  $effect(() => {
    const search = query.trim()
    if (search.length < 3 || search === initialQuery) {
      suggestions = []
      status = ""
      return
    }

    const cached = cache.get(search)
    if (cached) {
      suggestions = cached
      status = cached.length ? `${cached.length} suggestions available.` : ""
      return
    }

    const controller = new AbortController()
    suggestions = []
    status = ""

    const timer = setTimeout(async () => {
      status = "Loading suggestions."
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(search)}`,
          { signal: controller.signal }
        )
        if (!response.ok) throw new Error("Suggestions unavailable")
        const items = (await response.json()) as Anime[]
        const titles = [...new Set(items.map((item) => item.title))].slice(0, 8)
        cache.set(search, titles)
        suggestions = titles
        status = titles.length ? `${titles.length} suggestions available.` : ""
      } catch {
        status = ""
      }
    }, 400)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  })
</script>

<form action="/search" method="get" role="search" class="w-full max-w-2xl">
  <FieldGroup>
    <Field>
      <FieldLabel for="anime-search" class="sr-only">
        Search anime by title
      </FieldLabel>
      <div class="flex flex-col gap-3 sm:flex-row">
        <InputGroup class="h-12 flex-1 sm:h-14">
          <InputGroupInput
            id="anime-search"
            name="q"
            type="search"
            bind:value={query}
            minlength={2}
            maxlength={100}
            required
            autocomplete="off"
            list="anime-search-suggestions"
            aria-describedby="anime-search-help"
            placeholder="Search by anime title"
          />
          <InputGroupAddon>
            <HugeiconsIcon
              icon={Search01Icon}
              strokeWidth={2}
              aria-hidden="true"
            />
          </InputGroupAddon>
        </InputGroup>
        <Button type="submit" size="hero">Search anime</Button>
      </div>
      <datalist id="anime-search-suggestions">
        {#each suggestions as title (title)}
          <option value={title}></option>
        {/each}
      </datalist>
      <FieldDescription id="anime-search-help">
        Search in English, romaji, or Japanese.
      </FieldDescription>
      <span class="sr-only" role="status">{status}</span>
    </Field>
  </FieldGroup>
</form>
