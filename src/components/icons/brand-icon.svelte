<script lang="ts">
  import {
    brandIcons,
    type BrandIconData,
    type BrandIconName,
  } from "@/lib/brand-icons"
  import { cn } from "@/lib/utils"

  let {
    name,
    class: className,
    ...rest
  }: { name: BrandIconName; class?: string } & Record<
    string,
    unknown
  > = $props()

  const icon: BrandIconData = $derived(brandIcons[name])
</script>

<svg
  viewBox={icon.viewBox ?? "0 0 24 24"}
  fill="currentColor"
  aria-hidden="true"
  class={cn(className)}
  {...rest}
>
  <path d={icon.path} />
</svg>
