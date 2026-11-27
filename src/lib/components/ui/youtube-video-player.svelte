<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { fade, scale } from "svelte/transition"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    MaximizeScreenIcon,
    MinimizeScreenIcon,
    PlayIcon,
  } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"

  let {
    videoId,
    title,
    defaultExpanded = false,
    customThumbnail,
    autoPlay = false,
    className,
    containerClassName,
    expandedClassName,
    thumbnailClassName,
    thumbnailImageClassName,
    playButtonClassName,
    playIconClassName,
    titleClassName,
    controlsClassName,
    expandButtonClassName,
    backdropClassName,
    playerClassName,
    onClose,
  }: {
    videoId: string
    title?: string
    defaultExpanded?: boolean
    customThumbnail?: string
    autoPlay?: boolean
    className?: string
    containerClassName?: string
    expandedClassName?: string
    thumbnailClassName?: string
    thumbnailImageClassName?: string
    playButtonClassName?: string
    playIconClassName?: string
    titleClassName?: string
    controlsClassName?: string
    expandButtonClassName?: string
    backdropClassName?: string
    playerClassName?: string
    onClose?: () => void
  } = $props()

  function extractVideoId(id: string): string {
    if (!id) return ""
    const match = id.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|youtube-nocookie\.com\/embed\/)([\w-]{11})/
    )
    if (match) return match[1]

    if (id.includes("youtube.com") || id.includes("youtu.be")) {
      try {
        const url = new URL(id)
        if (id.includes("youtube.com")) {
          return url.searchParams.get("v") || ""
        }
        return url.pathname.substring(1)
      } catch {
        return id
      }
    }
    return id
  }

  let expanded = $state(untrack(() => defaultExpanded))
  let playing = $state(untrack(() => autoPlay))
  let isHovered = $state(false)

  const actualVideoId = $derived(extractVideoId(videoId))
  const thumbnailUrl = $derived(
    customThumbnail ||
      (actualVideoId
        ? `https://i.ytimg.com/vi/${actualVideoId}/maxresdefault.jpg`
        : "")
  )
  const embedUrl = $derived(
    `https://www.youtube-nocookie.com/embed/${actualVideoId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`
  )
  const showControls = $derived(!playing || isHovered || expanded)

  function toggleExpand() {
    const next = !expanded
    expanded = next
    if (!next) {
      onClose?.()
    }
  }

  function handlePlay() {
    playing = true
  }

  onMount(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && expanded) {
        expanded = false
        onClose?.()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  })
</script>

{#snippet controlsOverlay()}
  {#if showControls}
    <div
      transition:fade={{ duration: 200 }}
      class={cn("absolute top-2 right-2 z-20", controlsClassName)}
    >
      <Button
        variant="glass-dark"
        size="icon"
        onclick={toggleExpand}
        class={expandButtonClassName}
        aria-label={expanded ? "Minimize video" : "Maximize video"}
      >
        <span
          class="transition-transform duration-300 {expanded
            ? 'rotate-180'
            : ''}"
        >
          {#if expanded}
            <HugeiconsIcon
              icon={MinimizeScreenIcon}
              strokeWidth={2}
              class="h-4 w-4 md:h-5 md:w-5"
            />
          {:else}
            <HugeiconsIcon
              icon={MaximizeScreenIcon}
              strokeWidth={2}
              class="h-4 w-4 md:h-5 md:w-5"
            />
          {/if}
        </span>
      </Button>
    </div>
  {/if}
{/snippet}

{#snippet thumbAndOverlay()}
  <div
    class={cn(
      "absolute inset-0 overflow-hidden bg-gradient-to-br from-muted to-muted/80",
      thumbnailClassName
    )}
  >
    {#if thumbnailUrl}
      <img
        src={thumbnailUrl}
        alt={title || "Video thumbnail"}
        loading="lazy"
        decoding="async"
        class={cn(
          "absolute inset-0 size-full object-cover opacity-80 transition-opacity duration-300 hover:opacity-90",
          thumbnailImageClassName
        )}
      />
    {/if}
    <div
      class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30"
    ></div>
  </div>

  <div
    class="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center"
  >
    <Button
      size="play"
      variant="play"
      class={playButtonClassName}
      onclick={handlePlay}
      aria-label="Play video"
    >
      <HugeiconsIcon
        icon={PlayIcon}
        strokeWidth={2}
        class={cn(
          "size-6 translate-x-0.5 fill-primary text-primary md:size-8",
          playIconClassName
        )}
      />
    </Button>

    {#if title}
      <h3
        class={cn(
          "mt-4 line-clamp-2 max-w-md text-xs font-bold text-white drop-shadow-md sm:text-sm md:text-base",
          titleClassName
        )}
      >
        {title}
      </h3>
    {/if}
  </div>
{/snippet}

<!-- In-flow container -->
<div
  class={cn("relative w-full", expanded ? "invisible" : "visible", className)}
  role="group"
  aria-label={title ? `Video: ${title}` : "Video player"}
  onmouseenter={() => (isHovered = true)}
  onmouseleave={() => (isHovered = false)}
>
  <div
    class={cn(
      "overflow-hidden rounded-2xl border border-white/15 bg-card text-card-foreground shadow-xl",
      containerClassName
    )}
  >
    <div class={cn("relative aspect-video w-full bg-black", playerClassName)}>
      {#if !playing || expanded}
        {@render thumbAndOverlay()}
      {:else}
        <iframe
          src={embedUrl}
          title={title || "YouTube video player"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowfullscreen
          class="size-full border-0"
        ></iframe>
      {/if}

      {@render controlsOverlay()}
    </div>
  </div>
</div>

<!-- Expanded fixed modal -->
{#if expanded}
  <div
    transition:fade={{ duration: 200 }}
    class={cn(
      "fixed inset-0 z-50 bg-black/85 backdrop-blur-xl",
      backdropClassName
    )}
    onclick={toggleExpand}
    role="presentation"
    aria-label="Close expanded video"
  ></div>

  <div
    class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class={cn(
        "pointer-events-auto aspect-video max-h-full w-full max-w-5xl overflow-hidden rounded-2xl border border-white/20 bg-card text-card-foreground shadow-2xl",
        expandedClassName
      )}
      onmouseenter={() => (isHovered = true)}
      onmouseleave={() => (isHovered = false)}
      role="presentation"
    >
      <div
        class={cn("relative aspect-video size-full bg-black", playerClassName)}
      >
        {#if !playing}
          {@render thumbAndOverlay()}
        {:else}
          <iframe
            src={embedUrl}
            title={title || "YouTube video player"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowfullscreen
            class="size-full border-0"
          ></iframe>
        {/if}

        {@render controlsOverlay()}
      </div>
    </div>
  </div>
{/if}
