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

    // Same-origin candidates only: no third-party favicon service, in line with
    // the site's zero-telemetry policy. The first one that decodes wins.
    const base = faviconUrl.replace(/\/favicon\.ico$/, "")
    const candidates = [
      faviconUrl,
      `${base}/favicon.png`,
      `${base}/apple-touch-icon.png`,
    ]

    let cancelled = false
    let index = 0

    const tryNext = () => {
      if (cancelled || index >= candidates.length) return
      const probe = new Image()
      probe.referrerPolicy = "no-referrer"
      probe.onload = () => {
        if (cancelled) return
        faviconReady = true
      }
      probe.onerror = () => {
        index += 1
        tryNext()
      }
      probe.src = candidates[index]
    }

    tryNext()

    return () => {
      cancelled = true
    }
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
