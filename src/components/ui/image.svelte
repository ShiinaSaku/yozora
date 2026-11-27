<script lang="ts" module>
  import { type VariantProps, tv } from "tailwind-variants"

  export const imageVariants = tv({
    base: "size-full object-cover",
    variants: {
      variant: {
        default: "",
        zoom: "transition-transform duration-500 group-hover:scale-105",
        thumb:
          "object-cover transition-transform duration-200 group-data-highlighted:scale-105",
        heroBackdrop: "opacity-25 blur-2xl saturate-150",
        heroCover: "rounded-2xl shadow-2xl",
        heroBanner:
          "transform-gpu object-cover object-top opacity-85 transition-opacity duration-700 sm:object-center sm:opacity-90 dark:opacity-60 dark:sm:opacity-75",
        heroBlur:
          "scale-125 transform-gpu object-cover object-center opacity-55 blur-3xl dark:opacity-40 dark:sm:opacity-50",
        rounded: "rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  })

  export type ImageVariant = VariantProps<typeof imageVariants>["variant"]
</script>

<script lang="ts">
  import type { HTMLImgAttributes } from "svelte/elements"
  import { cn } from "@/lib/utils"

  let {
    fill,
    priority,
    quality: _quality,
    unoptimized: _unoptimized,
    decoding,
    loading,
    style,
    class: className,
    variant,
    alt = "",
    onload,
    onerror,
    ...rest
  }: Omit<HTMLImgAttributes, "class" | "style"> & {
    class?: string
    style?: string
    fill?: boolean
    priority?: boolean
    quality?: number
    unoptimized?: boolean
    variant?: ImageVariant
  } = $props()

  let isLoaded = $state(false)

  const fillStyle = $derived(
    fill
      ? `inset:0;height:100%;position:absolute;width:100%;${style ?? ""}`
      : style
  )
</script>

<!-- Direct-origin image delivery. AniList's medium, large, and extraLarge URLs are never proxied. -->
<img
  {alt}
  decoding={decoding ?? (priority ? "sync" : "async")}
  draggable="false"
  fetchpriority={priority ? "high" : undefined}
  loading={loading ?? (priority ? "eager" : "lazy")}
  onload={(event) => {
    isLoaded = true
    onload?.(event)
  }}
  {onerror}
  class={cn(imageVariants({ variant }), className)}
  data-loaded={isLoaded ? "true" : undefined}
  style={fillStyle}
  {...rest}
/>
