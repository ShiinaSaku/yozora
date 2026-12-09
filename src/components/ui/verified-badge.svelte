<script lang="ts">
  import { onDestroy } from "svelte"
  import { cn } from "@/lib/utils"

  let {
    size = "md",
    class: className,
  }: {
    size?: "sm" | "md" | "lg"
    class?: string
  } = $props()

  const iconSizes: Record<"sm" | "md" | "lg", string> = {
    sm: "size-3.5",
    md: "size-4",
    lg: "size-5",
  }

  let open = $state(false)
  let rootEl = $state<HTMLSpanElement | null>(null)
  let closeTimer: ReturnType<typeof setTimeout> | null = null

  const tooltipId = $props.id()

  function clearCloseTimer() {
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = null
    }
  }

  function openNow() {
    clearCloseTimer()
    open = true
  }

  function scheduleClose() {
    clearCloseTimer()
    closeTimer = setTimeout(() => {
      open = false
    }, 120)
  }

  function handleWindowPointerDown(event: PointerEvent) {
    if (!open || !rootEl) return
    if (event.target instanceof Node && !rootEl.contains(event.target)) {
      open = false
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (open && event.key === "Escape") {
      open = false
    }
  }

  onDestroy(clearCloseTimer)
</script>

<svelte:window
  onpointerdown={handleWindowPointerDown}
  onkeydown={handleWindowKeydown}
/>

{#snippet checkGlyph(sizeClass: string)}
  <!-- Humbleicons verified badge by Jiří Zralý (MIT) -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    class={cn(sizeClass, "shrink-0")}
    shape-rendering="geometricPrecision"
    aria-hidden="true"
  >
    <path
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
      d="M8.5 12.5L11 15l4.5-4.5m-.595-5.512l-.48-.659a3 3 0 0 0-4.85 0l-.48.659l-.804-.127a3 3 0 0 0-3.43 3.43l.127.804l-.659.48a3 3 0 0 0 0 4.85l.659.48l-.127.804a3 3 0 0 0 3.43 3.43l.804-.127l.48.659a3 3 0 0 0 4.85 0l.48-.659l.804.127a3 3 0 0 0 3.43-3.43l-.127-.804l.659-.48a3 3 0 0 0 0-4.85l-.659-.48l.127-.804a3 3 0 0 0-3.43-3.43z"
    />
  </svg>
{/snippet}

<span
  bind:this={rootEl}
  role="group"
  class={cn("relative z-20 inline-flex shrink-0 items-center", className)}
  onpointerenter={openNow}
  onpointerleave={scheduleClose}
>
  <button
    type="button"
    aria-label="Verified creator of Yozora"
    aria-expanded={open}
    aria-describedby={open ? tooltipId : undefined}
    onfocus={openNow}
    onblur={scheduleClose}
    onclick={(event) => {
      event.preventDefault()
      event.stopPropagation()
      clearCloseTimer()
      open = !open
    }}
    class="inline-flex cursor-pointer items-center justify-center rounded-full p-0.5 text-primary transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95"
  >
    {@render checkGlyph(iconSizes[size])}
  </button>

  {#if open}
    <div
      id={tooltipId}
      role="tooltip"
      class="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-2xl border border-border/70 bg-popover p-3 text-left text-xs text-popover-foreground shadow-xl backdrop-blur-md"
    >
      <div class="flex items-center gap-1.5 font-semibold text-foreground">
        {@render checkGlyph("size-3.5 text-primary")}
        <span>Verified Creator</span>
      </div>
      <p class="mt-1 leading-relaxed font-normal text-muted-foreground">
        This person is the creator of Yozora and this account is verified.
      </p>
    </div>
  {/if}
</span>
