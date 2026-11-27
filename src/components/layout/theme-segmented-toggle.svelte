<script lang="ts">
  import { onMount } from "svelte"
  import { setMode, userPrefersMode } from "mode-watcher"
  import {
    segmentedControlItemVariants,
    segmentedControlRootClassName,
  } from "@/lib/segmented-control"
  import { cn } from "@/lib/utils"

  type ThemeMode = "light" | "dark" | "system"

  const themeOptions: Array<{ value: ThemeMode; label: string }> = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" },
  ]

  let mounted = $state(false)
  onMount(() => {
    mounted = true
  })

  const itemClassName = segmentedControlItemVariants({
    size: "sm",
    state: "checked",
  })
</script>

{#if !mounted}
  <div class="h-7.5 w-44 animate-pulse rounded-lg bg-muted/40"></div>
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
        aria-checked={userPrefersMode.current === value}
        data-checked={userPrefersMode.current === value ? "" : undefined}
        class={cn(itemClassName, "px-3 py-1 font-semibold")}
        title={label}
        onclick={() => setMode(value)}
      >
        <span>{label}</span>
      </button>
    {/each}
  </div>
{/if}
