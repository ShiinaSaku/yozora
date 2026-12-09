<script lang="ts">
  import { onMount } from "svelte"
  import { Moon, Sun } from "@lucide/svelte"
  import { Button } from "@/lib/components/ui/button"
  import { toggleTheme, watchTheme, type ThemeSnapshot } from "@/lib/theme"

  let snapshot = $state<ThemeSnapshot>({ mode: "dark", resolved: "dark" })

  onMount(() =>
    watchTheme((next) => {
      snapshot = next
    })
  )
</script>

<Button
  variant="ghost"
  size="icon"
  onclick={toggleTheme}
  class="size-11 rounded-full text-muted-foreground hover:bg-muted/70 hover:text-foreground sm:size-8"
  aria-label={`Toggle theme (currently ${snapshot.mode})`}
  title={`Theme: ${snapshot.mode}`}
>
  {#if snapshot.resolved === "dark"}
    <Sun size={16} strokeWidth={1.85} aria-hidden="true" />
  {:else}
    <Moon size={16} strokeWidth={1.85} aria-hidden="true" />
  {/if}
  <span class="sr-only">Toggle theme</span>
</Button>
