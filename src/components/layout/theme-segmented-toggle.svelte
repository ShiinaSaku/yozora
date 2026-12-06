<script lang="ts">
  import { onMount } from "svelte"
  import { RadioGroup } from "bits-ui"
  import { Skeleton } from "@/lib/components/ui/skeleton"
  import {
    isThemeMode,
    setThemeMode,
    watchTheme,
    type ThemeMode,
  } from "@/lib/theme"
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
  <RadioGroup.Root
    aria-label="Theme Mode"
    aria-orientation="horizontal"
    orientation="horizontal"
    value={mode}
    onValueChange={(value) => {
      if (isThemeMode(value)) setThemeMode(value)
    }}
    class={segmentedControlRootClassName}
  >
    {#each themeOptions as { value, label } (value)}
      <RadioGroup.Item
        {value}
        data-checked={mode === value ? "" : undefined}
        class={cn(itemClassName, "px-3 py-1 font-semibold")}
      >
        {label}
      </RadioGroup.Item>
    {/each}
  </RadioGroup.Root>
{/if}
