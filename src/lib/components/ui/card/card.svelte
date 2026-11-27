<script lang="ts" module>
  import { type VariantProps, tv } from "tailwind-variants"

  export const cardVariants = tv({
    base: "group group/card relative flex flex-col overflow-hidden text-sm text-card-foreground",
    variants: {
      variant: {
        default: "rounded-2xl border border-border/50 bg-card",
        destructive:
          "rounded-2xl border border-destructive/30 bg-destructive/5",
        subtle: "rounded-2xl border border-border/40 bg-card shadow-2xs",
        shimmer:
          "animate-shimmer rounded-2xl border border-border/40 bg-card shadow-xs",
        success: "rounded-2xl border border-emerald-500/30 bg-emerald-500/5",
        interactive:
          "rounded-2xl border border-border/50 bg-card transition-all duration-250 ease-out hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl active:scale-95",
        large: "rounded-3xl border border-border/40 bg-card shadow-2xs",
        stat: "rounded-2xl border border-border/50 bg-card shadow-xs transition-colors hover:border-primary/30",
      },
      size: {
        default: "gap-6 py-6",
        sm: "gap-2.5 p-4",
        md: "gap-3 p-5",
        lg: "gap-4 p-6",
        xl: "gap-6 p-6 sm:p-8",
        stat: "items-center justify-center gap-1 p-4 text-center sm:p-5",
        none: "p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  })

  export type CardVariant = VariantProps<typeof cardVariants>["variant"]
  export type CardSize = VariantProps<typeof cardVariants>["size"]
</script>

<script lang="ts">
  import { cn, type WithElementRef } from "@/lib/utils.js"
  import type { HTMLAttributes } from "svelte/elements"

  let {
    ref = $bindable(null),
    class: className,
    variant = "default",
    size = "default",
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
    variant?: CardVariant
    size?: CardSize
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="card"
  data-size={size}
  class={cn(cardVariants({ variant, size }), className)}
  {...restProps}
>
  {@render children?.()}
</div>
