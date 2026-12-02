<script lang="ts">
  import { Pagination as PaginationPrimitive } from "bits-ui"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"
  import { buttonVariants } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: PaginationPrimitive.PrevButtonProps = $props()
</script>

{#snippet Fallback()}
  <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} />
  <span>Previous</span>
{/snippet}

<PaginationPrimitive.PrevButton
  bind:ref
  aria-label="Go to previous page"
  class={cn(
    buttonVariants({
      size: "default",
      variant: "ghost",
      class: "gap-1 px-2.5 sm:ps-2.5",
    }),
    className
  )}
  children={children || Fallback}
  {...restProps}
/>
