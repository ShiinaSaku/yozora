<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons"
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
  variant="outline"
  size="icon"
  onclick={toggleTheme}
  class="group size-9 rounded-xl border-border/70 bg-background/50 text-foreground hover:bg-accent/50 active:scale-95"
  aria-label={`Toggle theme (currently ${snapshot.mode})`}
  title={`Theme: ${snapshot.mode}`}
>
  <span class="dark:hidden" aria-hidden="true">
    <HugeiconsIcon
      icon={Sun03Icon}
      size={16}
      strokeWidth={2}
      class="text-amber-500 transition-transform duration-200 group-hover:rotate-12"
    />
  </span>
  <span class="hidden dark:block" aria-hidden="true">
    <HugeiconsIcon
      icon={Moon02Icon}
      size={16}
      strokeWidth={2}
      class="text-primary transition-transform duration-200 group-hover:-rotate-12"
    />
  </span>
  <span class="sr-only">Toggle theme</span>
</Button>
