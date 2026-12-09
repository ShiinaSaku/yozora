<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "@/lib/utils"

  let {
    class: className = "size-8",
    priority = false,
    ...rest
  }: HTMLAttributes<HTMLDivElement> & {
    /** True only for the header logo, which is above the fold on every page. */
    priority?: boolean
  } = $props()
</script>

<div class={cn("flex aspect-square shrink-0 select-none", className)} {...rest}>
  <img
    src="/logo.svg"
    alt=""
    width="64"
    height="64"
    class="size-full"
    loading={priority ? "eager" : "lazy"}
    decoding="async"
  />
</div>
