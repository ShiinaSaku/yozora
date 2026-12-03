<script lang="ts">
  import { onMount, untrack } from "svelte"
  import { fade, scale } from "svelte/transition"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    AlertCircleIcon,
    ArrowUpRight01Icon,
    MaximizeScreenIcon,
    MinimizeScreenIcon,
    PlayIcon,
    RefreshIcon,
  } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import {
    applySystemMediaMetadata,
    bindSystemMediaHandlers,
    claimActiveMedia,
    registerMediaPreemption,
    releaseSystemMediaSession,
    setSystemPlaybackState,
    setSystemPositionState,
  } from "@/lib/media-session"
  import { cn } from "@/lib/utils"

  const YT_ORIGIN_REGEX = /^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com$/

  let {
    videoId,
    title,
    album,
    defaultExpanded = false,
    customThumbnail,
    fallbackArtwork = [],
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
    album?: string
    defaultExpanded?: boolean
    customThumbnail?: string
    fallbackArtwork?: string[]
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

  const ownerId = $props.id()
  const clientOrigin =
    typeof window !== "undefined" ? window.location.origin : ""

  let expanded = $state(untrack(() => defaultExpanded))
  let playing = $state(untrack(() => autoPlay))
  let isHovered = $state(false)
  let iframeEl = $state<HTMLIFrameElement | null>(null)
  // Captured only when starting or expanding/minimizing so live playback ticks
  // never recompute `embedUrl` and reload the <iframe>.
  let embedStartSeconds = $state(0)
  let embedErrorCode = $state<number | null>(null)
  let thumbStep = $state<{ forId: string; index: number }>({
    forId: "",
    index: 0,
  })

  // Plain mutable playback cursor updated by postMessage ticks.
  let livePositionSeconds = 0
  let liveDurationSeconds = 0

  const actualVideoId = $derived(extractVideoId(videoId))
  const watchUrl = $derived(
    actualVideoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(actualVideoId)}`
      : ""
  )

  const thumbnailCandidates = $derived.by(() => {
    const urls = [
      customThumbnail,
      actualVideoId
        ? `https://i.ytimg.com/vi/${actualVideoId}/maxresdefault.jpg`
        : null,
      actualVideoId
        ? `https://i.ytimg.com/vi/${actualVideoId}/sddefault.jpg`
        : null,
      actualVideoId
        ? `https://i.ytimg.com/vi/${actualVideoId}/hqdefault.jpg`
        : null,
      actualVideoId
        ? `https://i.ytimg.com/vi/${actualVideoId}/mqdefault.jpg`
        : null,
      ...fallbackArtwork,
    ]
      .map((item) => item?.trim())
      .filter((item): item is string => Boolean(item))

    return Array.from(new Set(urls))
  })

  const activeThumbIndex = $derived(
    thumbStep.forId === actualVideoId ? thumbStep.index : 0
  )
  const thumbnailUrl = $derived(thumbnailCandidates[activeThumbIndex] ?? "")

  const embedUrl = $derived.by(() => {
    if (!actualVideoId) return ""
    const params = new URLSearchParams({
      autoplay: "1",
      rel: "0",
      modestbranding: "1",
      iv_load_policy: "3",
      playsinline: "1",
      enablejsapi: "1",
    })
    if (clientOrigin) {
      params.set("origin", clientOrigin)
    }
    if (embedStartSeconds >= 1) {
      params.set("start", String(Math.floor(embedStartSeconds)))
    }
    return `https://www.youtube-nocookie.com/embed/${actualVideoId}?${params.toString()}`
  })

  const showControls = $derived(!playing || isHovered || expanded)

  function advanceThumbnail() {
    if (activeThumbIndex < thumbnailCandidates.length - 1) {
      thumbStep = { forId: actualVideoId, index: activeThumbIndex + 1 }
    }
  }

  function handleThumbLoad(event: Event) {
    const img = event.currentTarget as HTMLImageElement
    // YouTube serves a 120x90 gray placeholder with HTTP 200 when maxresdefault/sddefault is missing.
    if (
      img.src.includes("ytimg.com") &&
      img.naturalWidth > 0 &&
      img.naturalWidth <= 120
    ) {
      advanceThumbnail()
    }
  }

  function postPlayerCommand(func: string, args: unknown[] = []) {
    if (!iframeEl?.contentWindow) return
    iframeEl.contentWindow.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "*"
    )
  }

  function syncYouTubeMediaSession() {
    if (!actualVideoId) return
    claimActiveMedia(ownerId)
    applySystemMediaMetadata(ownerId, {
      title: title || "Official Trailer",
      artist: "YouTube · Official Trailer",
      album: album || title || "Yozora",
      artwork: [...thumbnailCandidates],
    })
  }

  function handlePlay() {
    embedErrorCode = null
    embedStartSeconds = Math.floor(livePositionSeconds)
    playing = true
    syncYouTubeMediaSession()
    setSystemPlaybackState(ownerId, "playing")
  }

  function toggleExpand() {
    if (playing) {
      embedStartSeconds = Math.floor(livePositionSeconds)
    }
    const next = !expanded
    expanded = next
    if (!next) {
      if (defaultExpanded) {
        releaseSystemMediaSession(ownerId)
      }
      onClose?.()
    }
  }

  function onIframeLoad() {
    if (!iframeEl?.contentWindow) return
    iframeEl.contentWindow.postMessage(
      JSON.stringify({ event: "listening", id: ownerId }),
      "*"
    )
    if (playing) {
      syncYouTubeMediaSession()
    }
  }

  function handleWindowKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && expanded) {
      expanded = false
      onClose?.()
    }
  }

  function handleWindowMessage(event: MessageEvent) {
    if (!YT_ORIGIN_REGEX.test(event.origin)) return
    if (iframeEl?.contentWindow && event.source !== iframeEl.contentWindow) {
      return
    }
    let payload: unknown = event.data
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload)
      } catch {
        return
      }
    }
    if (!payload || typeof payload !== "object") return

    const msg = payload as {
      event?: string
      info?:
        | number
        | {
            currentTime?: number
            duration?: number
            playerState?: number
          }
    }

    if (msg.event === "onError" && typeof msg.info === "number") {
      embedErrorCode = msg.info
      setSystemPlaybackState(ownerId, "paused")
      return
    }

    if (msg.event === "onStateChange" && typeof msg.info === "number") {
      if (msg.info === 1) {
        syncYouTubeMediaSession()
        setSystemPlaybackState(ownerId, "playing")
      } else if (msg.info === 2) {
        setSystemPlaybackState(ownerId, "paused")
      } else if (msg.info === 0) {
        setSystemPlaybackState(ownerId, "paused")
        livePositionSeconds = 0
        embedStartSeconds = 0
      }
      return
    }

    if (
      msg.event === "infoDelivery" &&
      msg.info &&
      typeof msg.info === "object"
    ) {
      if (
        typeof msg.info.currentTime === "number" &&
        Number.isFinite(msg.info.currentTime)
      ) {
        livePositionSeconds = msg.info.currentTime
      }
      if (
        typeof msg.info.duration === "number" &&
        Number.isFinite(msg.info.duration)
      ) {
        liveDurationSeconds = msg.info.duration
      }
      if (msg.info.playerState === 1) {
        setSystemPlaybackState(ownerId, "playing")
      } else if (msg.info.playerState === 2) {
        setSystemPlaybackState(ownerId, "paused")
      }
      if (liveDurationSeconds > 0) {
        setSystemPositionState(
          ownerId,
          liveDurationSeconds,
          livePositionSeconds,
          1
        )
      }
    }
  }

  onMount(() => {
    if (playing) {
      syncYouTubeMediaSession()
    }

    const stopPreempt = registerMediaPreemption(ownerId, () => {
      postPlayerCommand("pauseVideo")
    })

    const unbindHandlers = bindSystemMediaHandlers({
      onPlay: () => {
        if (!playing) {
          handlePlay()
        } else {
          postPlayerCommand("playVideo")
        }
      },
      onPause: () => postPlayerCommand("pauseVideo"),
      onStop: () => {
        postPlayerCommand("stopVideo")
        livePositionSeconds = 0
        embedStartSeconds = 0
      },
      onSeekBackward: (offset) => {
        const target = Math.max(0, livePositionSeconds - (offset || 10))
        livePositionSeconds = target
        postPlayerCommand("seekTo", [target, true])
      },
      onSeekForward: (offset) => {
        const target =
          liveDurationSeconds > 0
            ? Math.min(
                liveDurationSeconds,
                livePositionSeconds + (offset || 10)
              )
            : livePositionSeconds + (offset || 10)
        livePositionSeconds = target
        postPlayerCommand("seekTo", [target, true])
      },
      onSeekTo: (time) => {
        livePositionSeconds = time
        postPlayerCommand("seekTo", [time, true])
      },
    })

    return () => {
      stopPreempt()
      unbindHandlers()
      releaseSystemMediaSession(ownerId)
    }
  })
</script>

<svelte:window
  onkeydown={handleWindowKeyDown}
  onmessage={handleWindowMessage}
/>

{#snippet controlsOverlay()}
  {#if !embedErrorCode}
    <div
      class={cn(
        "absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 transition-opacity duration-200",
        showControls
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0",
        controlsClassName
      )}
    >
      {#if watchUrl && (expanded || isHovered)}
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on YouTube"
          class="hidden items-center gap-1 rounded-xl border border-white/15 bg-black/55 px-2.5 py-1.5 text-xs font-semibold text-white/90 backdrop-blur-md transition-colors hover:bg-black/75 sm:inline-flex"
          data-slot="g2-surface"
        >
          <span>YouTube</span>
          <HugeiconsIcon
            icon={ArrowUpRight01Icon}
            size={12}
            strokeWidth={2.2}
          />
        </a>
      {/if}

      <Button
        variant="glass-dark"
        size="icon-sm"
        onclick={toggleExpand}
        class={cn("rounded-xl", expandButtonClassName)}
        data-slot="g2-surface"
        aria-label={expanded ? "Minimize video" : "Maximize video"}
      >
        {#if expanded}
          <HugeiconsIcon icon={MinimizeScreenIcon} size={16} strokeWidth={2} />
        {:else}
          <HugeiconsIcon icon={MaximizeScreenIcon} size={16} strokeWidth={2} />
        {/if}
      </Button>
    </div>
  {/if}
{/snippet}

{#snippet errorFallback()}
  <div
    class="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-zinc-950/95 p-6 text-center"
  >
    <div
      class="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-amber-400"
      data-slot="g2-surface"
    >
      <HugeiconsIcon icon={AlertCircleIcon} size={22} strokeWidth={2} />
    </div>
    <div class="flex flex-col gap-1">
      <p class="text-sm font-bold text-white">
        {embedErrorCode === 101 || embedErrorCode === 150
          ? "Embedding disabled for this trailer"
          : "Trailer playback blocked or unavailable"}
      </p>
      <p class="max-w-sm text-xs text-zinc-400">
        The video owner or your browser restricted embedded playback. You can
        open it directly on YouTube.
      </p>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onclick={() => {
          embedErrorCode = null
        }}
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-transform active:scale-95"
        data-slot="g2-surface"
      >
        <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2.2} />
        Retry
      </button>
      {#if watchUrl}
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 active:scale-95"
          data-slot="g2-surface"
        >
          Watch on YouTube
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} strokeWidth={2} />
        </a>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet thumbAndOverlay()}
  <div
    class={cn(
      "absolute inset-0 overflow-hidden bg-zinc-900",
      thumbnailClassName
    )}
  >
    {#if thumbnailUrl}
      <img
        src={thumbnailUrl}
        alt={title || "Video thumbnail"}
        loading="lazy"
        decoding="async"
        onload={handleThumbLoad}
        onerror={advanceThumbnail}
        class={cn(
          "absolute inset-0 size-full object-cover opacity-85 transition-transform duration-500 group-hover/yt:scale-[1.02]",
          thumbnailImageClassName
        )}
      />
    {/if}
    <div
      class="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-black/35"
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

{#if !defaultExpanded}
  <div
    class={cn(
      "group/yt relative w-full",
      expanded ? "invisible" : "visible",
      className
    )}
    role="region"
    aria-label={title ? `Video: ${title}` : "Video player"}
    onmouseenter={() => (isHovered = true)}
    onmouseleave={() => (isHovered = false)}
  >
    <div
      data-slot="youtube-video-player"
      class={cn(
        "overflow-hidden rounded-2xl border border-white/15 bg-card text-card-foreground shadow-xl",
        containerClassName
      )}
    >
      <div class={cn("relative aspect-video w-full bg-black", playerClassName)}>
        {#if embedErrorCode !== null}
          {@render errorFallback()}
        {:else if !playing || expanded}
          {@render thumbAndOverlay()}
        {:else}
          <iframe
            bind:this={iframeEl}
            src={embedUrl}
            title={title || "YouTube video player"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
            onload={onIframeLoad}
            class="size-full border-0"
          ></iframe>
        {/if}

        {@render controlsOverlay()}
      </div>
    </div>
  </div>
{/if}

{#if expanded}
  <div
    transition:fade={{ duration: 180 }}
    class={cn(
      "fixed inset-0 z-50 bg-black/85 backdrop-blur-xl",
      backdropClassName
    )}
    onclick={toggleExpand}
    role="presentation"
    aria-label="Close expanded video"
  ></div>

  <div
    class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10"
  >
    <div
      transition:scale={{ duration: 180, start: 0.96 }}
      role="dialog"
      tabindex={-1}
      aria-modal="true"
      aria-label={title || "Trailer cinema player"}
      data-slot="youtube-video-player"
      class={cn(
        "pointer-events-auto aspect-video max-h-[calc(100dvh-2rem)] w-full max-w-5xl overflow-hidden rounded-2xl border border-white/20 bg-zinc-950 text-white shadow-2xl sm:rounded-3xl",
        expandedClassName
      )}
      onmouseenter={() => (isHovered = true)}
      onmouseleave={() => (isHovered = false)}
    >
      <div
        class={cn("relative aspect-video size-full bg-black", playerClassName)}
      >
        {#if embedErrorCode !== null}
          {@render errorFallback()}
        {:else if !playing}
          {@render thumbAndOverlay()}
        {:else}
          <iframe
            bind:this={iframeEl}
            src={embedUrl}
            title={title || "YouTube video player"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
            onload={onIframeLoad}
            class="size-full border-0"
          ></iframe>
        {/if}

        {@render controlsOverlay()}
      </div>
    </div>
  </div>
{/if}
