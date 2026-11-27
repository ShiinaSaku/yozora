<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui"
  import * as InputGroup from "@/lib/components/ui/input-group/index.js"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { SearchIcon } from "@hugeicons/core-free-icons"
  import { cn } from "@/lib/utils.js"

  let {
    ref = $bindable(null),
    class: className,
    value = $bindable(""),
    ...restProps
  }: CommandPrimitive.InputProps = $props()
</script>

<div data-slot="command-input-wrapper" class="p-1 pb-0">
  <InputGroup.Root
    class="h-8! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2!"
  >
    <CommandPrimitive.Input
      bind:value
      data-slot="command-input"
      class={cn(
        "h-8 w-full flex-1 appearance-none border-0 bg-transparent px-2 text-sm outline-hidden",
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
