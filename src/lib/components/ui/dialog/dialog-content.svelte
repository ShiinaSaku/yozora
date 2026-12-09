<script lang="ts">
  import { Dialog as DialogPrimitive } from "bits-ui"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Cancel01Icon } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button/index.js"
  import { cn, type WithoutChildrenOrChild } from "@/lib/utils.js"
  import DialogOverlay from "./dialog-overlay.svelte"
  import DialogPortal from "./dialog-portal.svelte"
  import type { Snippet } from "svelte"
  import type { ComponentProps } from "svelte"

  let {
    ref = $bindable(null),
    class: className,
    portalProps,
    children,
    showCloseButton = true,
    ...restProps
  }: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
    portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>
    children: Snippet
    showCloseButton?: boolean
  } = $props()
</script>

{#snippet content()}
  {@render children?.()}
  {#if showCloseButton}
    <DialogPrimitive.Close data-slot="dialog-close">
      {#snippet child({ props })}
        <Button
          variant="ghost"
          class="absolute top-2 right-2"
          size="icon-sm"
          {...props}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
          <span class="sr-only">Close</span>
        </Button>
      {/snippet}
    </DialogPrimitive.Close>
  {/if}
{/snippet}

{#snippet transitionChild({
  props,
  open,
}: {
  props: Record<string, unknown>
  open: boolean
})}
  <div {...props} inert={!open}>
    {@render content()}
  </div>
{/snippet}

<DialogPortal {...portalProps}>
  <DialogOverlay />
  <DialogPrimitive.Content
    bind:ref
    data-slot="dialog-content"
    child={transitionChild}
    class={cn(
      "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%_-_2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm",
      "transition-[opacity,scale] ease-out motion-reduce:transition-none starting:scale-[.98] starting:opacity-0 data-closed:pointer-events-none! data-closed:scale-[.98] data-closed:opacity-0",
      className
    )}
    {...restProps}
  >
    {@render content()}
  </DialogPrimitive.Content>
</DialogPortal>
