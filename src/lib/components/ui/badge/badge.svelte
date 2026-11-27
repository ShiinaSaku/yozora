<script lang="ts" module>
  import { badgeVariants } from "./badge-variants"
</script>

<script lang="ts">
  import { cn, type WithElementRef } from "@/lib/utils.js"
  import type { HTMLAnchorAttributes } from "svelte/elements"
  import type { BadgeVariant } from "./badge-variants"

  let {
    ref = $bindable(null),
    href,
    class: className,
    variant = "default",
    children,
    ...restProps
  }: WithElementRef<HTMLAnchorAttributes> & {
    variant?: BadgeVariant
  } = $props()
</script>

<svelte:element
  this={href ? "a" : "span"}
  bind:this={ref}
  data-slot="badge"
  {href}
  class={cn(badgeVariants({ variant }), className)}
  {...restProps}
>
  {@render children?.()}
</svelte:element>
