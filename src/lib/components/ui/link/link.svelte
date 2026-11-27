<script lang="ts" module>
  export { linkVariants, type LinkVariant } from "./link-variants"
</script>

<script lang="ts">
  import type { Snippet } from "svelte"
  import type { HTMLAnchorAttributes } from "svelte/elements"
  import { cn } from "@/lib/utils"
  import { linkVariants, type LinkVariant } from "./link-variants"

  let {
    href,
    variant = "default",
    class: className,
    children,
    ...rest
  }: HTMLAnchorAttributes & {
    href: string
    variant?: LinkVariant
    class?: string
    children?: Snippet
  } = $props()
</script>

<a {...rest} {href} class={cn(linkVariants({ variant }), className)}>
  {@render children?.()}
</a>
