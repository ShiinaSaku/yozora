<script lang="ts">
  import type { SVGAttributes } from "svelte/elements"
  import { brandIcons, type BrandIconName } from "@/lib/brand-icons"
  import { cn } from "@/lib/utils"

  let {
    name,
    class: className,
    title,
    ...rest
  }: {
    name: BrandIconName
    class?: string
    /** Accessible label. Omit when the icon sits next to visible text. */
    title?: string
  } & SVGAttributes<SVGSVGElement> = $props()

  const icon = $derived(brandIcons[name])
</script>

<!-- The mark's viewBox is preserved and aspect ratio is met, so wide marks
     letterbox inside the square slot instead of stretching or clipping.
     width/height are a defensive 1em fallback: a utility class that fails to
     load must not collapse the mark to zero size. -->
<svg
  viewBox={icon.viewBox}
  role={title ? "img" : undefined}
  aria-label={title}
  aria-hidden={title ? undefined : "true"}
  focusable="false"
  preserveAspectRatio="xMidYMid meet"
  width="1em"
  height="1em"
  shape-rendering="geometricPrecision"
  class={cn("inline-block size-4 shrink-0", className)}
  {...rest}
>
  <!-- Trusted, hand-maintained markup from src/lib/brand-icons.ts (no user input). -->
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html icon.body}
</svg>
