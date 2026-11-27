<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ContrastIcon } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import { toggleTheme, watchTheme, type ThemeSnapshot } from "@/lib/theme"

  let mounted = $state(false)
  let snapshot = $state<ThemeSnapshot>({ mode: "dark", resolved: "dark" })

  const isDark = $derived(snapshot.resolved === "dark")

  onMount(() => {
    mounted = true
    return watchTheme((next) => {
      snapshot = next
    })
  })
</script>

{#if !mounted}
  <div class="size-9 rounded-xl bg-muted/30"></div>
{:else}
  <Button
    variant="ghost"
    size="icon-sm"
    onclick={toggleTheme}
    class="group size-9 cursor-pointer active:scale-95"
    aria-label={`Toggle theme (currently ${snapshot.mode})`}
    title={`Theme: ${snapshot.mode}`}
  >
    <HugeiconsIcon
      icon={ContrastIcon}
      strokeWidth={2}
      class="size-4 overflow-visible transition-colors duration-200 {isDark
        ? 'text-primary'
        : 'text-amber-500'}"
    />
    <span class="sr-only">Toggle theme</span>
  </Button>
{/if}
