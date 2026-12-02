<script lang="ts">
  import { Pagination as PaginationPrimitive } from "bits-ui"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
  import { buttonVariants } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: PaginationPrimitive.NextButtonProps = $props()
</script>

{#snippet Fallback()}
  <span>Next</span>
  <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
{/snippet}

<PaginationPrimitive.NextButton
  bind:ref
  aria-label="Go to next page"
  class={cn(
    buttonVariants({
      size: "default",
      variant: "ghost",
      class: "gap-1 px-2.5 sm:pe-2.5",
    }),
    className
  )}
  children={children || Fallback}
  {...restProps}
/>
