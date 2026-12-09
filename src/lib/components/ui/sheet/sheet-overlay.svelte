<script lang="ts">
  import { Dialog as SheetPrimitive } from "bits-ui"
  import { cn } from "@/lib/utils.js"

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SheetPrimitive.OverlayProps = $props()
</script>

<SheetPrimitive.Overlay
  bind:ref
  data-slot="sheet-overlay"
  class={cn(
    "fixed inset-0 z-50 bg-black/10 transition-opacity duration-100 ease-out supports-backdrop-filter:backdrop-blur-xs motion-reduce:transition-none starting:opacity-0 data-closed:pointer-events-none! data-closed:opacity-0",
    className
  )}
  {...restProps}
/>
