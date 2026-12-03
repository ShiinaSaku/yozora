<script lang="ts">
  import { onMount } from "svelte"
  import { Skeleton } from "@/lib/components/ui/skeleton"
  import { setThemeMode, watchTheme, type ThemeMode } from "@/lib/theme"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"

  const themeOptions: Array<{ value: ThemeMode; label: string }> = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" },
  ]

  let mounted = $state(false)
  let mode = $state<ThemeMode>("dark")

  onMount(() => {
    mounted = true
    return watchTheme((next) => {
      mode = next.mode
    })
  })

  const itemClassName = segmentedControlItemVariants({
    size: "sm",
    state: "checked",
  })
</script>

{#if !mounted}
  <Skeleton class="h-8 w-44 rounded-lg" />
{:else}
  <div
    id="theme-mode-segmented-group"
    role="radiogroup"
    aria-label="Theme Mode"
    class={segmentedControlRootClassName}
  >
    {#each themeOptions as { value, label } (value)}
      <button
        type="button"
        role="radio"
        id={`theme-mode-${value}`}
        aria-checked={mode === value}
        data-checked={mode === value ? "" : undefined}
        class={cn(itemClassName, "px-3 py-1 font-semibold")}
        title={label}
        onclick={() => setThemeMode(value)}
      >
        <span>{label}</span>
      </button>
    {/each}
  </div>
{/if}
