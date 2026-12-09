<script lang="ts">
  import { Dialog as DialogPrimitive } from "bits-ui"
  import { cn } from "@/lib/utils.js"

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DialogPrimitive.OverlayProps = $props()
</script>

<DialogPrimitive.Overlay
  bind:ref
  data-slot="dialog-overlay"
  class={cn(
    "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs",
    "transition-opacity ease-out motion-reduce:transition-none starting:opacity-0 data-closed:pointer-events-none! data-closed:opacity-0",
    className
  )}
  {...restProps}
/>
