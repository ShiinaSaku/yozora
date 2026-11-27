<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { UserGroupIcon } from "@hugeicons/core-free-icons"
  import { Link } from "@/lib/components/ui/link"
  import { getCharacterUrl } from "@/lib/utils/slug"
  import type { AnimeCharacter } from "@/lib/types/anime"

  let { characters }: { characters: AnimeCharacter[] } = $props()
</script>

{#if characters.length > 0}
  <section class="flex flex-col gap-4">
    <div class="flex items-center gap-2.5">
      <div
        class="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"
      >
        <HugeiconsIcon icon={UserGroupIcon} size={18} strokeWidth={2} />
      </div>
      <h2 class="text-lg font-bold tracking-tight text-foreground">
        Main Characters ({characters.length})
      </h2>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {#each characters as char (char.id)}
        <Link
          href={getCharacterUrl({ id: char.id, name: { full: char.name } })}
          variant="card-character"
          class="group flex items-center justify-between"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div
              class="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
            >
              <img
                src={char.image || "https://placehold.co/100x100"}
                alt={char.name}
                loading="lazy"
                decoding="async"
                sizes="48px"
                class="size-full object-cover"
              />
            </div>
            <div class="flex min-w-0 flex-col">
              <span
                class="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary"
              >
                {char.name}
              </span>
              <span class="text-xs text-muted-foreground capitalize">
                {char.role.toLowerCase()}
              </span>
            </div>
          </div>

          {#if char.voiceActor}
            <div class="flex shrink-0 items-center gap-2.5 text-right">
              <div class="flex flex-col">
                <span
                  class="max-w-28 truncate text-xs font-medium text-foreground"
                >
                  {char.voiceActor.name}
                </span>
                <span class="text-xs text-muted-foreground">
                  {char.voiceActor.language || "Japanese"}
                </span>
              </div>
              {#if char.voiceActor.image}
                <div
                  class="relative size-9 shrink-0 overflow-hidden rounded-full bg-muted"
                >
                  <img
                    src={char.voiceActor.image}
                    alt={char.voiceActor.name}
                    loading="lazy"
                    decoding="async"
                    sizes="36px"
                    class="size-full object-cover"
                  />
                </div>
              {/if}
            </div>
          {/if}
        </Link>
      {/each}
    </div>
  </section>
{/if}
