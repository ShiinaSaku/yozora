<script lang="ts">
  import { onMount } from "svelte"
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
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
    class="size-4 text-amber-500 transition-transform duration-200 group-hover:rotate-12 dark:text-primary dark:group-hover:-rotate-12"
  >
    <g
      fill="none"
      stroke="currentColor"
      stroke-linecap="square"
      stroke-linejoin="round"
      stroke-width="1.5"
    >
      <path
        d="M12 18.308a6.308 6.308 0 1 0 0-12.616a6.308 6.308 0 0 0 0 12.616Z"
      />
      <path
        d="M17.974 14.031a6.308 6.308 0 0 1-8.005-8.005a6.308 6.308 0 1 0 8.005 8.005ZM16.46 16.46l2.788 2.788M18.308 12h3.942m-3.002-7.248L16.46 7.54M12 1.75v3.942M7.54 7.54L4.752 4.752M5.692 12H1.75m5.79 4.46l-2.788 2.788m7.248-.94v3.942"
      />
    </g>
  </svg>
  <span class="sr-only">Toggle theme</span>
</Button>
