<script lang="ts">
  import { Pagination as PaginationPrimitive } from "bits-ui"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"
  import { buttonVariants } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PaginationPrimitive.PrevButtonProps = $props()
</script>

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
  {...restProps}
>
  <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} />
  <span class="hidden sm:block">Previous</span>
</PaginationPrimitive.PrevButton>
