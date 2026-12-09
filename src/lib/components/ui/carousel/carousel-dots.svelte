<script lang="ts">
  import { cn, type WithElementRef } from "@/lib/utils.js"
  import type { HTMLAttributes } from "svelte/elements"
  import { getEmblaContext } from "./context.js"

  let {
    ref = $bindable(null),
    class: className,
    count = 0,
    labels = [],
    jump = false,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
    count?: number
    labels?: string[]
    jump?: boolean
  } = $props()

  const emblaCtx = getEmblaContext("<Carousel.Dots/>")

  const snaps = $derived(
    emblaCtx.scrollSnaps.length > 0
      ? emblaCtx.scrollSnaps
      : Array.from({ length: count }, (_, index) => index)
  )
</script>

{#if snaps.length > 1}
  <div
    bind:this={ref}
    data-slot="carousel-dots"
    role="tablist"
    aria-label="Choose slide"
    class={cn("flex items-center gap-1", className)}
    {...restProps}
  >
    {#each snaps as _, index (index)}
      {@const active = index === emblaCtx.selectedIndex}
      <button
        type="button"
        role="tab"
        aria-selected={active}
        aria-label={labels[index]
          ? `Show ${labels[index]}`
          : `Go to slide ${index + 1}`}
        onclick={() => emblaCtx.scrollTo(index, jump)}
        class="relative grid size-7 cursor-pointer place-items-center rounded-full before:absolute before:-inset-x-1.5 before:-inset-y-2.5 before:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-6"
      >
        <span
          aria-hidden="true"
          class={cn(
            "block size-1.5 rounded-full transition-colors duration-200",
            active ? "bg-foreground" : "bg-foreground/25 hover:bg-foreground/50"
          )}
        ></span>
      </button>
    {/each}
  </div>
{/if}
