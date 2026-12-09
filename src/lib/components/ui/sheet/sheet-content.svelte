<script lang="ts" module>
  export type Side = "top" | "right" | "bottom" | "left"
</script>

<script lang="ts">
  import { Dialog as SheetPrimitive } from "bits-ui"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Cancel01Icon } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button/index.js"
  import { cn, type WithoutChildrenOrChild } from "@/lib/utils.js"
  import SheetOverlay from "./sheet-overlay.svelte"
  import SheetPortal from "./sheet-portal.svelte"
  import type { Snippet } from "svelte"
  import type { ComponentProps } from "svelte"

  let {
    ref = $bindable(null),
    class: className,
    side = "right",
    showCloseButton = true,
    portalProps,
    children,
    ...restProps
  }: WithoutChildrenOrChild<SheetPrimitive.ContentProps> & {
    portalProps?: WithoutChildrenOrChild<ComponentProps<typeof SheetPortal>>
    side?: Side
    showCloseButton?: boolean
    children: Snippet
  } = $props()
</script>

{#snippet transitionChild({
  props,
  open,
}: {
  props: Record<string, unknown>
  open: boolean
})}
  <div {...props} inert={!open}>
    {@render children?.()}
    {#if showCloseButton}
      <SheetPrimitive.Close data-slot="sheet-close">
        {#snippet child({ props })}
          <Button
            variant="ghost"
            class="absolute top-3 right-3"
            size="icon-sm"
            {...props}
          >
            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
            <span class="sr-only">Close</span>
          </Button>
        {/snippet}
      </SheetPrimitive.Close>
    {/if}
  </div>
{/snippet}

<SheetPortal {...portalProps}>
  <SheetOverlay />
  <SheetPrimitive.Content
    bind:ref
    data-slot="sheet-content"
    data-side={side}
    child={transitionChild}
    class={cn(
      "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg duration-200 ease-in-out data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
      "transition-[opacity,translate] motion-reduce:transition-none starting:opacity-0 data-closed:pointer-events-none! data-closed:opacity-0",
      "data-[side=bottom]:starting:translate-y-8 data-[side=left]:starting:-translate-x-8 data-[side=right]:starting:translate-x-8 data-[side=top]:starting:-translate-y-8 data-[side=bottom]:data-closed:translate-y-8 data-[side=left]:data-closed:-translate-x-8 data-[side=right]:data-closed:translate-x-8 data-[side=top]:data-closed:-translate-y-8",
      className
    )}
    {...restProps}
  ></SheetPrimitive.Content>
</SheetPortal>
