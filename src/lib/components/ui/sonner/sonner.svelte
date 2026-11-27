<script lang="ts">
  import { onMount } from "svelte"
  import { watchTheme, type ResolvedTheme } from "@/lib/theme"
  import {
    Toaster as Sonner,
    type ToasterProps as SonnerProps,
  } from "svelte-sonner"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons"
  import { MultiplicationSignCircleIcon } from "@hugeicons/core-free-icons"
  import { InformationCircleIcon } from "@hugeicons/core-free-icons"
  import { Alert02Icon } from "@hugeicons/core-free-icons"

  let { ...restProps }: SonnerProps = $props()

  // Sonner paints its own chrome, so it needs the resolved theme (not "system").
  let theme = $state<ResolvedTheme>("dark")
  onMount(() => {
    // svelte-sonner puts `tabindex="-1"` on its live-region <section>, which
    // Astro's audit flags as tabindex on a non-interactive element. The section
    // is never focused — the alt+T hotkey focuses the inner <ol> — so dropping
    // the attribute keeps the behaviour and clears the warning.
    document
      .querySelector('section[aria-label^="Notifications"]')
      ?.removeAttribute("tabindex")

    return watchTheme((next) => {
      theme = next.resolved
    })
  })
</script>

<Sonner
  {theme}
  class="toaster group"
  style="--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border);"
  toastOptions={{
    classes: {
      toast: "cn-toast",
    },
  }}
  {...restProps}
>
  {#snippet loadingIcon()}
    <HugeiconsIcon
      icon={Loading03Icon}
      strokeWidth={2}
      class="size-4 animate-spin"
    />
  {/snippet}
  {#snippet successIcon()}
    <HugeiconsIcon
      icon={CheckmarkCircle02Icon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet errorIcon()}
    <HugeiconsIcon
      icon={MultiplicationSignCircleIcon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet infoIcon()}
    <HugeiconsIcon
      icon={InformationCircleIcon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet warningIcon()}
    <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} class="size-4" />
  {/snippet}
</Sonner>
