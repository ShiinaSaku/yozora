<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements"
  import { cn } from "@/lib/utils"

  let { class: className = "size-8", ...rest }: HTMLAttributes<HTMLDivElement> =
    $props()
</script>

<div
  class={cn(
    "relative flex aspect-square shrink-0 items-center justify-center rounded-xl border border-border/60 bg-card/80 select-none",
    className
  )}
  {...rest}
>
  <img
    src="/favicon-192.png"
    alt=""
    width={192}
    height={192}
    class="size-full object-contain select-none"
    loading="eager"
    decoding="async"
  />
</div>
