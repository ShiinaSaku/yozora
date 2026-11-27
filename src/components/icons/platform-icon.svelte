<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Globe02Icon } from "@hugeicons/core-free-icons"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import type { BrandIconName } from "@/lib/brand-icons"
  import { cn } from "@/lib/utils"

  let {
    icon,
    faviconUrl,
    class: className,
    alt = "",
  }: {
    icon: BrandIconName | null
    /** Direct-origin favicon for links without a curated mark. */
    faviconUrl?: string
    class?: string
    alt?: string
  } = $props()

  // Favourites are upgraded only after the image actually decoded. Rendering
  // the <img> during SSR would show a broken-image glyph whenever a site has no
  // /favicon.ico, and a JS-driven `onerror` cannot rescue server-only markup.
  let faviconReady = $state(false)

  onMount(() => {
    if (icon || !faviconUrl) return

    // Only swap in the icon after it decodes: a failed lookup must fall back to
    // the globe rather than render a broken-image glyph.
    const probe = new Image()
    probe.referrerPolicy = "no-referrer"
    probe.onload = () => {
      faviconReady = true
    }
    probe.src = faviconUrl
  })
</script>

{#if icon}
  <BrandIcon name={icon} class={className} />
{:else if faviconReady}
  <img
    src={faviconUrl}
    {alt}
    width="16"
    height="16"
    loading="lazy"
    decoding="async"
    referrerpolicy="no-referrer"
    class={cn(
      "inline-block size-4 shrink-0 rounded-[3px] object-contain",
      className
    )}
  />
{:else}
  <HugeiconsIcon
    icon={Globe02Icon}
    size={16}
    strokeWidth={2}
    aria-hidden="true"
    class={cn("shrink-0", className)}
  />
{/if}
