<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui"
  import * as InputGroup from "@/lib/components/ui/input-group/index.js"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { SearchIcon } from "@hugeicons/core-free-icons"
  import { cn } from "@/lib/utils.js"

  const fallbackId = $props.id()

  let {
    ref = $bindable(null),
    id = fallbackId,
    class: className,
    value = $bindable(""),
    ...restProps
  }: CommandPrimitive.InputProps = $props()
</script>

<!--
  Padding is symmetric on purpose. `p-1 pb-0` removed the bottom inset, so the
  input sat flush against whatever followed it: the loading row, the empty
  state, or — with an empty palette — the dialog's bottom edge, while still
  having 8px above and to the sides.

  The list supplies its own separation below (CommandGroup uses p-1), so this
  only needs to match the left/right/top inset, not add a second gap.
-->
<div data-slot="command-input-wrapper" class="p-1.5 sm:p-1">
  <InputGroup.Root
    class="h-10! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2.5! sm:h-9!"
  >
    <CommandPrimitive.Input
      {id}
      bind:value
      data-slot="command-input"
      class={cn(
        "h-10 w-full flex-1 appearance-none border-0 bg-transparent px-2 text-base outline-hidden sm:h-9 sm:text-sm",
        "placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...restProps}
    />
    <InputGroup.Addon>
      <HugeiconsIcon
        icon={SearchIcon}
        strokeWidth={2}
        class="size-4 shrink-0 opacity-50"
      />
    </InputGroup.Addon>
  </InputGroup.Root>
</div>
