<script lang="ts">
  import { onMount } from "svelte"
  import { mode, setMode, userPrefersMode } from "mode-watcher"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ContrastIcon } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"

  let mounted = $state(false)
  onMount(() => {
    mounted = true
  })

  const isDark = $derived(mode.current === "dark")

  function toggleTheme() {
    const theme = userPrefersMode.current
    if (theme === "system") {
      setMode(isDark ? "light" : "dark")
    } else if (theme === "dark") {
      setMode("light")
    } else {
      setMode("dark")
    }
  }
</script>

{#if !mounted}
  <div class="size-9 rounded-xl bg-muted/30"></div>
{:else}
  <Button
    variant="ghost"
    size="icon-sm"
    onclick={toggleTheme}
    class="group size-9 cursor-pointer active:scale-95"
    aria-label={`Toggle theme (currently ${userPrefersMode.current})`}
    title={`Theme: ${userPrefersMode.current}`}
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
