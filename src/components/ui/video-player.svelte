<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    AlertCircleIcon,
    ArrowUpRight01Icon,
    GoBackward10SecIcon,
    GoForward10SecIcon,
    MaximizeScreenIcon,
    MinimizeScreenIcon,
    PauseIcon,
    PictureInPictureExitIcon,
    PictureInPictureOnIcon,
    PlayIcon,
    RefreshIcon,
    RepeatIcon,
    RepeatOneIcon,
    VolumeHighIcon,
    VolumeLowIcon,
    VolumeOffIcon,
  } from "@hugeicons/core-free-icons"
  import { cn } from "@/lib/utils"
  import {
    applySystemMediaMetadata,
    bindSystemMediaHandlers,
    claimActiveMedia,
    registerMediaPreemption,
    releaseSystemMediaSession,
    setSystemPlaybackState,
    setSystemPositionState,
    type MediaArtworkSource,
  } from "@/lib/media-session"

  const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
  const IDLE_HIDE_MS = 2200

  let {
    src,
    fallbackSources = [],
    audioSrc,
    poster,
    autoplay = false,
    loop = $bindable(false),
    mode = "video",
    title,
    artist,
    album,
    artwork = [],
    hasNext = false,
    hasPrev = false,
    onPlayNext,
    onPlayPrev,
    class: className,
    onPlayingChange,
    onEnded,
  }: {
    src: string
    fallbackSources?: string[]
    audioSrc?: string
    poster?: string
    autoplay?: boolean
    loop?: boolean
    mode?: "video" | "audio"
    title?: string
    artist?: string
    album?: string
    artwork?: Array<string | MediaArtworkSource | null | undefined>
    hasNext?: boolean
    hasPrev?: boolean
    onPlayNext?: () => void
    onPlayPrev?: () => void
    class?: string
    onPlayingChange?: (playing: boolean) => void
    onEnded?: () => void
  } = $props()

  const ownerId = $props.id()

  let shellEl = $state<HTMLDivElement | null>(null)
  let videoEl = $state<HTMLVideoElement | null>(null)
  let scrubEl = $state<HTMLDivElement | null>(null)
  let speedContainerEl = $state<HTMLDivElement | null>(null)

  const candidateSources = $derived.by(() => {
    // In audio-only mode, stream the compact .ogg audio asset first (~15x
    // smaller than full 1080p WebM video) to eliminate audio buffering stalls.
    const ordered =
      mode === "audio" && audioSrc
        ? [audioSrc, src, ...fallbackSources]
        : [src, ...fallbackSources, audioSrc]
    return Array.from(
      new Set(
        ordered
          .map((item) => item?.trim())
          .filter((item): item is string => Boolean(item))
      )
    )
  })

  // Track which primary `src` each fallback/error state belongs to so a new
  // `src` prop automatically resets cleanly without `$effect` state writes.
  let sourceFallback = $state<{ forSrc: string; index: number }>({
    forSrc: "",
    index: 0,
  })
  const sourceIndex = $derived(
    sourceFallback.forSrc === src ? sourceFallback.index : 0
  )
  const activeSrc = $derived(candidateSources[sourceIndex] ?? src)

  let failedSrc = $state<string | null>(null)
  const hasFailed = $derived(failedSrc === activeSrc)

  let isPlaying = $state(false)
  let isBuffering = $state(false)
  let hasReadyData = $state(false)
  let isVideoAudioOnly = $state(false)
  let duration = $state(0)
  let currentTime = $state(0)
  let bufferedEnd = $state(0)
  let volume = $state(1)
  let muted = $state(false)
  let playbackRate = $state(1)
  let showRemaining = $state(false)
  let isFullscreen = $state(false)
  let isPip = $state(false)
  let isPipSupported = $state(false)
  let speedMenuOpen = $state(false)
  let showControls = $state(true)
  let isPointerInside = $state(false)
  let isControlsHovered = $state(false)
  let isScrubbing = $state(false)
  let scrubRect = $state<DOMRect | null>(null)
  let hoverScrubRatio = $state<number | null>(null)
  let hoverScrubX = $state(0)
  let seekPulse = $state<{ label: string; key: number } | null>(null)

  let idleTimer: ReturnType<typeof setTimeout> | null = null
  let pulseTimer: ReturnType<typeof setTimeout> | null = null

  const effectiveAudioMode = $derived(mode === "audio" || isVideoAudioOnly)
  const displayRatio = $derived(
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0
  )
  const bufferedRatio = $derived(
    duration > 0 ? Math.min(1, Math.max(0, bufferedEnd / duration)) : 0
  )
  const controlsVisible = $derived(
    effectiveAudioMode ||
      !isPlaying ||
      isScrubbing ||
      isControlsHovered ||
      speedMenuOpen ||
      showControls
  )

  function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
    const whole = Math.floor(seconds)
    const h = Math.floor(whole / 3600)
    const m = Math.floor((whole % 3600) / 60)
    const s = whole % 60
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    }
    return `${m}:${String(s).padStart(2, "0")}`
  }

  const timeLeftText = $derived(
    showRemaining && duration > 0
      ? `-${formatTime(Math.max(0, duration - currentTime))}`
      : formatTime(currentTime)
  )

  function clearIdleTimer() {
    if (idleTimer !== null) {
      clearTimeout(idleTimer)
      idleTimer = null
    }
  }

  function bumpControlsIdle() {
    showControls = true
    clearIdleTimer()
    if (
      isPlaying &&
      !effectiveAudioMode &&
      !isControlsHovered &&
      !speedMenuOpen
    ) {
      idleTimer = setTimeout(() => {
        showControls = false
      }, IDLE_HIDE_MS)
    }
  }

  function flashSeek(label: string) {
    if (pulseTimer !== null) clearTimeout(pulseTimer)
    seekPulse = { label, key: Date.now() }
    pulseTimer = setTimeout(() => {
      seekPulse = null
    }, 550)
  }

  function syncMediaSessionMetadata() {
    if (!title) return
    applySystemMediaMetadata(ownerId, {
      title,
      artist: artist || album || "Yozora",
      album: album || "Yozora",
      artwork: [...artwork, ...(poster ? [poster] : [])],
    })
  }

  function safePlay(el: HTMLVideoElement | null) {
    if (!el) return
    claimActiveMedia(ownerId)
    syncMediaSessionMetadata()
    void el.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        return
      }
      if (error instanceof DOMException && error.name === "NotSupportedError") {
        tryFallbackSource()
      }
    })
  }

  export function togglePaused() {
    if (!videoEl) return
    speedMenuOpen = false
    bumpControlsIdle()
    if (videoEl.paused || videoEl.ended) {
      if (hasFailed) {
        retryLoad()
        return
      }
      safePlay(videoEl)
    } else {
      videoEl.pause()
    }
  }

  function pausePlayback() {
    if (videoEl && !videoEl.paused) {
      videoEl.pause()
    }
  }

  function seekBy(deltaSeconds: number) {
    if (!videoEl || !Number.isFinite(videoEl.duration)) return
    const target = Math.max(
      0,
      Math.min(videoEl.duration, videoEl.currentTime + deltaSeconds)
    )
    videoEl.currentTime = target
    currentTime = target
    setSystemPositionState(ownerId, videoEl.duration, target, playbackRate)
    flashSeek(`${deltaSeconds > 0 ? "+" : ""}${Math.round(deltaSeconds)}s`)
    bumpControlsIdle()
  }

  function seekTo(seconds: number) {
    if (!videoEl || !Number.isFinite(videoEl.duration)) return
    const target = Math.max(0, Math.min(videoEl.duration, seconds))
    videoEl.currentTime = target
    currentTime = target
    setSystemPositionState(ownerId, videoEl.duration, target, playbackRate)
  }

  function tryFallbackSource() {
    if (sourceIndex < candidateSources.length - 1) {
      sourceFallback = { forSrc: src, index: sourceIndex + 1 }
      failedSrc = null
      isBuffering = true
    } else {
      failedSrc = activeSrc
      isBuffering = false
      isPlaying = false
      onPlayingChange?.(false)
    }
  }

  function retryLoad() {
    sourceFallback = { forSrc: src, index: 0 }
    failedSrc = null
    isBuffering = true
    if (videoEl) {
      videoEl.load()
      safePlay(videoEl)
    }
  }

  function toggleMute() {
    if (!videoEl) return
    if (muted || volume === 0) {
      muted = false
      if (volume === 0) volume = 0.8
    } else {
      muted = true
    }
    videoEl.muted = muted
    videoEl.volume = volume
  }

  function setVolume(next: number) {
    const clamped = Math.max(0, Math.min(1, next))
    volume = clamped
    muted = clamped === 0
    if (videoEl) {
      videoEl.volume = clamped
      videoEl.muted = muted
    }
  }

  function setRate(rate: number) {
    playbackRate = rate
    if (videoEl) videoEl.playbackRate = rate
    speedMenuOpen = false
    setSystemPositionState(ownerId, duration, currentTime, rate)
  }

  async function toggleFullscreen() {
    const video = videoEl as
      | (HTMLVideoElement & {
          webkitEnterFullscreen?: () => void
        })
      | null

    if (typeof document === "undefined") return

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        return
      }
      if (document.fullscreenEnabled && shellEl?.requestFullscreen) {
        await shellEl.requestFullscreen()
        return
      }
      // iPhone Safari exposes video-level native fullscreen instead of Element.requestFullscreen.
      if (video && typeof video.webkitEnterFullscreen === "function") {
        video.webkitEnterFullscreen()
      }
    } catch {
      if (video && typeof video.webkitEnterFullscreen === "function") {
        try {
          video.webkitEnterFullscreen()
        } catch {
          // Ignore fullscreen rejection.
        }
      }
    }
  }

  async function togglePip() {
    if (!videoEl || typeof document === "undefined") return
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture()
      } else if (
        document.pictureInPictureEnabled &&
        !videoEl.disablePictureInPicture
      ) {
        await videoEl.requestPictureInPicture()
      }
    } catch {
      // Ignore PiP rejection when stream isn't ready.
    }
  }

  function updateScrubFromClientX(clientX: number, rect: DOMRect) {
    if (rect.width <= 0 || duration <= 0) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    seekTo(ratio * duration)
  }

  function onScrubPointerDown(event: PointerEvent) {
    if (!scrubEl || duration <= 0) return
    event.preventDefault()
    event.stopPropagation()
    scrubEl.setPointerCapture(event.pointerId)
    scrubRect = scrubEl.getBoundingClientRect()
    isScrubbing = true
    updateScrubFromClientX(event.clientX, scrubRect)
    bumpControlsIdle()
  }

  function onScrubPointerMove(event: PointerEvent) {
    if (!scrubEl) return
    const rect = scrubRect ?? scrubEl.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.min(
      1,
      Math.max(0, (event.clientX - rect.left) / rect.width)
    )
    hoverScrubRatio = ratio
    hoverScrubX = Math.max(
      28,
      Math.min(rect.width - 28, event.clientX - rect.left)
    )

    if (isScrubbing) {
      updateScrubFromClientX(event.clientX, rect)
    }
  }

  function onScrubPointerUp(event: PointerEvent) {
    if (scrubEl && scrubEl.hasPointerCapture(event.pointerId)) {
      scrubEl.releasePointerCapture(event.pointerId)
    }
    isScrubbing = false
    scrubRect = null
    bumpControlsIdle()
  }

  function onScrubKeyDown(event: KeyboardEvent) {
    if (duration <= 0) return
    const step = event.shiftKey ? 10 : 5
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault()
      seekBy(-step)
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault()
      seekBy(step)
    } else if (event.key === "Home") {
      event.preventDefault()
      seekTo(0)
    } else if (event.key === "End") {
      event.preventDefault()
      seekTo(duration)
    }
  }

  function handleWindowKeyDown(event: KeyboardEvent) {
    if (!shellEl) return
    const active = document.activeElement
    if (!active || !shellEl.contains(active)) return
    if (
      active.tagName === "INPUT" ||
      active.tagName === "TEXTAREA" ||
      active.getAttribute("role") === "slider"
    ) {
      return
    }

    switch (event.key) {
      case " ":
      case "k":
      case "K":
        if (active.tagName !== "BUTTON" && active.tagName !== "A") {
          event.preventDefault()
          togglePaused()
        } else if (event.key !== " ") {
          event.preventDefault()
          togglePaused()
        }
        break
      case "j":
      case "J":
      case "ArrowLeft":
        event.preventDefault()
        seekBy(-10)
        break
      case "l":
      case "L":
      case "ArrowRight":
        event.preventDefault()
        seekBy(10)
        break
      case "m":
      case "M":
        event.preventDefault()
        toggleMute()
        break
      case "f":
      case "F":
        if (!effectiveAudioMode) {
          event.preventDefault()
          void toggleFullscreen()
        }
        break
      case "r":
      case "R":
        event.preventDefault()
        loop = !loop
        break
      case "Escape":
        if (speedMenuOpen) {
          event.preventDefault()
          speedMenuOpen = false
        }
        break
      default:
        if (/^[0-9]$/.test(event.key) && duration > 0) {
          event.preventDefault()
          seekTo((Number(event.key) / 10) * duration)
        }
        break
    }
  }

  function handleWindowClick(event: MouseEvent) {
    if (!speedMenuOpen) return
    if (speedContainerEl && !speedContainerEl.contains(event.target as Node)) {
      speedMenuOpen = false
    }
  }

  function onStagePointerUp(event: PointerEvent) {
    if (event.pointerType === "touch") {
      if (showControls && isPlaying) {
        clearIdleTimer()
        showControls = false
      } else {
        bumpControlsIdle()
      }
      return
    }
    if (speedMenuOpen) {
      speedMenuOpen = false
      return
    }
    togglePaused()
  }

  function updateBuffered() {
    if (!videoEl || videoEl.buffered.length === 0) {
      bufferedEnd = 0
      return
    }
    try {
      bufferedEnd = videoEl.buffered.end(videoEl.buffered.length - 1)
    } catch {
      bufferedEnd = 0
    }
  }

  onMount(() => {
    isPipSupported = Boolean(document.pictureInPictureEnabled)

    const onFullscreenChange = () => {
      isFullscreen = Boolean(shellEl && document.fullscreenElement === shellEl)
    }
    const onEnterPip = () => {
      isPip = true
    }
    const onLeavePip = () => {
      isPip = false
    }
    const onWebkitBeginFullscreen = () => {
      isFullscreen = true
    }
    const onWebkitEndFullscreen = () => {
      isFullscreen = false
    }

    document.addEventListener("fullscreenchange", onFullscreenChange)
    const currentVideo = videoEl
    currentVideo?.addEventListener("enterpictureinpicture", onEnterPip)
    currentVideo?.addEventListener("leavepictureinpicture", onLeavePip)
    currentVideo?.addEventListener(
      "webkitbeginfullscreen",
      onWebkitBeginFullscreen
    )
    currentVideo?.addEventListener("webkitendfullscreen", onWebkitEndFullscreen)

    const stopPreempt = registerMediaPreemption(ownerId, pausePlayback)

    const unbindMedia = bindSystemMediaHandlers({
      onPlay: () => safePlay(videoEl),
      onPause: () => pausePlayback(),
      onStop: () => {
        pausePlayback()
        if (videoEl) videoEl.currentTime = 0
      },
      onSeekBackward: (offset) => seekBy(-(offset || 10)),
      onSeekForward: (offset) => seekBy(offset || 10),
      onSeekTo: (time) => seekTo(time),
      onPreviousTrack: hasPrev && onPlayPrev ? () => onPlayPrev() : undefined,
      onNextTrack: hasNext && onPlayNext ? () => onPlayNext() : undefined,
    })

    if (autoplay && videoEl) {
      safePlay(videoEl)
    }

    return () => {
      clearIdleTimer()
      if (pulseTimer !== null) clearTimeout(pulseTimer)
      document.removeEventListener("fullscreenchange", onFullscreenChange)
      currentVideo?.removeEventListener("enterpictureinpicture", onEnterPip)
      currentVideo?.removeEventListener("leavepictureinpicture", onLeavePip)
      currentVideo?.removeEventListener(
        "webkitbeginfullscreen",
        onWebkitBeginFullscreen
      )
      currentVideo?.removeEventListener(
        "webkitendfullscreen",
        onWebkitEndFullscreen
      )
      stopPreempt()
      unbindMedia()
      releaseSystemMediaSession(ownerId)
    }
  })
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeyDown} />

<div
  bind:this={shellEl}
  data-slot="video-player"
  role="region"
  aria-label={title ? `Media player: ${title}` : "Media player"}
  onpointerenter={() => {
    isPointerInside = true
    bumpControlsIdle()
  }}
  onpointermove={() => {
    if (isPointerInside) bumpControlsIdle()
  }}
  onpointerleave={() => {
    isPointerInside = false
    if (isPlaying && !effectiveAudioMode && !speedMenuOpen) {
      showControls = false
    }
  }}
  class={cn(
    "group/player relative aspect-video w-full overflow-hidden bg-zinc-950 text-white",
    isFullscreen && "rounded-none!",
    className
  )}
>
  {#key activeSrc}
    <video
      bind:this={videoEl}
      src={activeSrc}
      {poster}
      {loop}
      playsinline
      {autoplay}
      preload="auto"
      class={cn(
        "size-full object-contain transition-opacity duration-300",
        effectiveAudioMode && "pointer-events-none opacity-0"
      )}
      onloadedmetadata={() => {
        if (!videoEl) return
        duration = Number.isFinite(videoEl.duration) ? videoEl.duration : 0
        videoEl.playbackRate = playbackRate
        videoEl.volume = volume
        videoEl.muted = muted
        isVideoAudioOnly = videoEl.videoWidth === 0
        setSystemPositionState(ownerId, duration, currentTime, playbackRate)
      }}
      onloadeddata={() => {
        hasReadyData = true
        failedSrc = null
        isBuffering = false
        if (videoEl) isVideoAudioOnly = videoEl.videoWidth === 0
        updateBuffered()
        if (hasReadyData) syncMediaSessionMetadata()
      }}
      ontimeupdate={() => {
        if (!videoEl || isScrubbing) return
        currentTime = videoEl.currentTime
        setSystemPositionState(
          ownerId,
          duration,
          videoEl.currentTime,
          playbackRate
        )
      }}
      onprogress={updateBuffered}
      oncanplay={() => {
        hasReadyData = true
        isBuffering = false
        updateBuffered()
      }}
      oncanplaythrough={() => {
        isBuffering = false
        updateBuffered()
      }}
      onwaiting={() => (isBuffering = true)}
      onplaying={() => {
        claimActiveMedia(ownerId)
        isPlaying = true
        isBuffering = false
        failedSrc = null
        onPlayingChange?.(true)
        syncMediaSessionMetadata()
        setSystemPlaybackState(ownerId, "playing")
        setSystemPositionState(ownerId, duration, currentTime, playbackRate)
        bumpControlsIdle()
      }}
      onpause={() => {
        isPlaying = false
        onPlayingChange?.(false)
        setSystemPlaybackState(ownerId, "paused")
        clearIdleTimer()
        showControls = true
      }}
      onended={() => {
        isPlaying = false
        onPlayingChange?.(false)
        setSystemPlaybackState(ownerId, "paused")
        showControls = true
        if (!loop) onEnded?.()
      }}
      onerror={() => {
        tryFallbackSource()
      }}
    >
      <track kind="captions" label="Captions unavailable" />
    </video>
  {/key}

  {#if !effectiveAudioMode && !hasFailed}
    <div
      class="absolute inset-0 cursor-pointer"
      role="presentation"
      onpointerup={onStagePointerUp}
      ondblclick={() => void toggleFullscreen()}
    ></div>
  {/if}

  {#if effectiveAudioMode && !hasFailed}
    <div
      class="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden bg-zinc-950 px-6 pb-14 sm:gap-4 sm:pb-16"
      data-slot="theme-player-audio-mode"
    >
      {#if poster}
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-30 blur-3xl saturate-150"
        />
      {/if}
      <div
        class="pointer-events-none absolute inset-0 bg-radial from-black/25 via-zinc-950/65 to-zinc-950"
        aria-hidden="true"
      ></div>

      <button
        type="button"
        onclick={togglePaused}
        aria-label={isPlaying ? "Pause audio" : "Play audio"}
        class="group/disc relative z-10 flex size-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-zinc-900 shadow-2xl ring-1 ring-white/10 transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-95 sm:size-36"
        data-slot="g2-surface"
      >
        {#if poster}
          <img
            src={poster}
            alt={title || "Artwork"}
            class="size-full object-cover transition-transform duration-500 group-hover/disc:scale-105"
          />
        {:else}
          <img
            src="/favicon-512.png"
            alt="Yozora"
            class="size-16 object-contain opacity-85"
          />
        {/if}

        <span
          class={cn(
            "absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-[2px] transition-opacity duration-200",
            isPlaying ? "opacity-0 group-hover/disc:opacity-100" : "opacity-100"
          )}
        >
          <span
            class="grid size-11 place-items-center rounded-full bg-white text-zinc-950 shadow-xl"
          >
            <HugeiconsIcon
              icon={isPlaying ? PauseIcon : PlayIcon}
              size={18}
              strokeWidth={2.5}
              class={isPlaying ? "" : "translate-x-0.5"}
            />
          </span>
        </span>
      </button>

      {#if title || artist}
        <div
          class="relative z-10 flex max-w-md flex-col items-center gap-0.5 text-center"
        >
          {#if title}
            <p class="line-clamp-1 text-sm font-bold text-white sm:text-base">
              {title}
            </p>
          {/if}
          {#if artist}
            <p class="line-clamp-1 text-xs font-medium text-zinc-300">
              {artist}
            </p>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if !effectiveAudioMode && !hasFailed}
    {#if seekPulse}
      {#key seekPulse.key}
        <div
          class="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 animate-video-player-flash rounded-2xl border border-white/20 bg-black/70 px-4 py-2 font-mono text-sm font-bold text-white backdrop-blur-md"
          data-slot="g2-surface"
        >
          {seekPulse.label}
        </div>
      {/key}
    {:else if isBuffering}
      <div
        class="pointer-events-none absolute top-1/2 left-1/2 z-20 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 backdrop-blur-md"
      >
        <span
          class="size-6 animate-spin rounded-full border-2 border-white/25 border-t-white"
        ></span>
      </div>
    {:else if !isPlaying}
      <button
        type="button"
        onclick={togglePaused}
        aria-label="Play video"
        class="absolute top-1/2 left-1/2 z-20 flex size-15 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/95 text-zinc-950 shadow-2xl backdrop-blur-md transition-transform duration-150 ease-out hover:scale-105 active:scale-95 sm:size-16"
      >
        <HugeiconsIcon
          icon={PlayIcon}
          size={24}
          strokeWidth={2.5}
          class="translate-x-0.5 fill-current"
        />
      </button>
    {/if}
  {/if}

  {#if hasFailed}
    <div
      class="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-zinc-950/95 p-6 text-center"
    >
      <div
        class="flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-amber-400"
        data-slot="g2-surface"
      >
        <HugeiconsIcon icon={AlertCircleIcon} size={22} strokeWidth={2} />
      </div>
      <div class="flex flex-col gap-1">
        <p class="text-sm font-bold text-white">
          Stream unavailable on this device
        </p>
        <p class="max-w-sm text-xs text-zinc-400">
          Your browser or network blocked this media stream. Retry or open the
          direct file.
        </p>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onclick={retryLoad}
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-transform active:scale-95"
          data-slot="g2-surface"
        >
          <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2.2} />
          Retry
        </button>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 active:scale-95"
          data-slot="g2-surface"
        >
          Open Direct Stream
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} strokeWidth={2} />
        </a>
      </div>
    </div>
  {/if}

  <div
    role="presentation"
    onpointerenter={() => {
      isControlsHovered = true
      clearIdleTimer()
    }}
    onpointerleave={() => {
      isControlsHovered = false
      bumpControlsIdle()
    }}
    class={cn(
      "absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-linear-to-t from-black/90 via-black/55 to-transparent px-3 pt-12 pb-3 transition-opacity duration-200 sm:px-5 sm:pb-3.5",
      controlsVisible
        ? "pointer-events-auto opacity-100"
        : "pointer-events-none opacity-0"
    )}
  >
    <div
      bind:this={scrubEl}
      role="slider"
      tabindex={0}
      aria-label="Seek timeline"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(currentTime)}
      aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
      onpointerdown={onScrubPointerDown}
      onpointermove={onScrubPointerMove}
      onpointerup={onScrubPointerUp}
      onpointercancel={onScrubPointerUp}
      onpointerleave={() => {
        if (!isScrubbing) hoverScrubRatio = null
      }}
      onkeydown={onScrubKeyDown}
      class="group/scrub relative flex h-5 w-full cursor-pointer touch-none items-center outline-none"
    >
      {#if hoverScrubRatio !== null && duration > 0}
        <div
          class="pointer-events-none absolute bottom-6 -translate-x-1/2 rounded-lg border border-white/15 bg-zinc-950/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-white shadow-lg backdrop-blur-md"
          style={`left: ${hoverScrubX}px`}
          data-slot="g2-surface"
        >
          {formatTime(hoverScrubRatio * duration)}
        </div>
      {/if}

      <div
        class="relative h-1 w-full overflow-hidden rounded-full bg-white/25 transition-[height] duration-150 ease-out group-hover/scrub:h-1.5 group-focus-visible/scrub:h-1.5"
      >
        <div
          class="absolute inset-y-0 left-0 rounded-full bg-white/35"
          style={`width: ${(bufferedRatio * 100).toFixed(2)}%`}
        ></div>
        <div
          class="absolute inset-y-0 left-0 rounded-full bg-white"
          style={`width: ${(displayRatio * 100).toFixed(2)}%`}
        ></div>
      </div>

      <span
        class={cn(
          "pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md ring-2 ring-black/25 transition-transform duration-150 ease-out",
          isScrubbing
            ? "scale-125"
            : "scale-0 group-hover/scrub:scale-100 group-focus-visible/scrub:scale-100"
        )}
        style={`left: ${(displayRatio * 100).toFixed(2)}%`}
      ></span>
    </div>

    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onclick={togglePaused}
          aria-label={isPlaying ? "Pause" : "Play"}
          class="grid size-9 cursor-pointer place-items-center rounded-full bg-white text-zinc-950 shadow-sm transition-transform duration-150 ease-out hover:scale-105 active:scale-95"
        >
          <HugeiconsIcon
            icon={isPlaying ? PauseIcon : PlayIcon}
            size={16}
            strokeWidth={2.5}
            class={isPlaying ? "" : "translate-x-0.5 fill-current"}
          />
        </button>

        <button
          type="button"
          onclick={() => seekBy(-10)}
          aria-label="Back 10 seconds"
          title="Back 10s (J)"
          class="grid size-8.5 cursor-pointer place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
        >
          <HugeiconsIcon icon={GoBackward10SecIcon} size={17} strokeWidth={2} />
        </button>

        <button
          type="button"
          onclick={() => seekBy(10)}
          aria-label="Forward 10 seconds"
          title="Forward 10s (L)"
          class="grid size-8.5 cursor-pointer place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
        >
          <HugeiconsIcon icon={GoForward10SecIcon} size={17} strokeWidth={2} />
        </button>

        <button
          type="button"
          onclick={() => (showRemaining = !showRemaining)}
          aria-label="Toggle remaining time"
          class="ml-0.5 cursor-pointer rounded-lg px-2 py-1 font-mono text-xs font-medium text-white/90 transition-colors hover:bg-white/15"
          data-slot="g2-surface"
        >
          {timeLeftText}
          <span class="text-white/50"> / {formatTime(duration)}</span>
        </button>
      </div>

      <div class="flex items-center gap-1 sm:gap-1.5">
        <div class="group/vol flex items-center gap-1.5">
          <button
            type="button"
            onclick={toggleMute}
            aria-label={muted || volume === 0 ? "Unmute" : "Mute"}
            title="Mute (M)"
            class="grid size-8.5 cursor-pointer place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
          >
            <HugeiconsIcon
              icon={muted || volume === 0
                ? VolumeOffIcon
                : volume < 0.5
                  ? VolumeLowIcon
                  : VolumeHighIcon}
              size={17}
              strokeWidth={2}
            />
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            oninput={(event) =>
              setVolume(
                Number((event.currentTarget as HTMLInputElement).value)
              )}
            aria-label="Volume"
            class="hidden h-1 w-16 cursor-pointer accent-white sm:block"
          />
        </div>

        <button
          type="button"
          onclick={() => (loop = !loop)}
          aria-label={loop ? "Disable repeat" : "Repeat track"}
          aria-pressed={loop}
          title="Repeat (R)"
          class={cn(
            "grid size-8.5 cursor-pointer place-items-center rounded-full transition-colors active:scale-95",
            loop
              ? "bg-white text-zinc-950"
              : "text-white/85 hover:bg-white/15 hover:text-white"
          )}
        >
          <HugeiconsIcon
            icon={loop ? RepeatOneIcon : RepeatIcon}
            size={16}
            strokeWidth={2}
          />
        </button>

        <div bind:this={speedContainerEl} class="relative">
          <button
            type="button"
            onclick={(event) => {
              event.stopPropagation()
              speedMenuOpen = !speedMenuOpen
            }}
            aria-label="Playback speed"
            aria-expanded={speedMenuOpen}
            class={cn(
              "flex h-8 min-w-10 cursor-pointer items-center justify-center rounded-xl px-2 font-mono text-xs font-semibold transition-colors active:scale-95",
              speedMenuOpen || playbackRate !== 1
                ? "bg-white text-zinc-950"
                : "text-white/90 hover:bg-white/15"
            )}
            data-slot="g2-surface"
          >
            {playbackRate}×
          </button>

          {#if speedMenuOpen}
            <div
              role="menu"
              aria-label="Playback speed options"
              class="absolute right-0 bottom-full z-30 mb-2 flex flex-col gap-0.5 rounded-2xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-xl"
              data-slot="g2-surface"
            >
              {#each PLAYBACK_RATES as rate (rate)}
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={playbackRate === rate}
                  onclick={() => setRate(rate)}
                  class={cn(
                    "cursor-pointer rounded-xl px-3 py-1.5 text-left font-mono text-xs font-semibold transition-colors",
                    playbackRate === rate
                      ? "bg-white text-zinc-950"
                      : "text-zinc-200 hover:bg-white/10"
                  )}
                  data-slot="g2-surface"
                >
                  {rate}×
                </button>
              {/each}
            </div>
          {/if}
        </div>

        {#if !effectiveAudioMode && isPipSupported}
          <button
            type="button"
            onclick={() => void togglePip()}
            aria-label={isPip
              ? "Exit picture in picture"
              : "Picture in picture"}
            title="Picture in Picture"
            class={cn(
              "hidden size-8.5 cursor-pointer place-items-center rounded-full transition-colors active:scale-95 sm:grid",
              isPip
                ? "bg-white text-zinc-950"
                : "text-white/85 hover:bg-white/15 hover:text-white"
            )}
          >
            <HugeiconsIcon
              icon={isPip ? PictureInPictureExitIcon : PictureInPictureOnIcon}
              size={16}
              strokeWidth={2}
            />
          </button>
        {/if}

        {#if !effectiveAudioMode}
          <button
            type="button"
            onclick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            title="Fullscreen (F)"
            class="grid size-8.5 cursor-pointer place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white active:scale-95"
          >
            <HugeiconsIcon
              icon={isFullscreen ? MinimizeScreenIcon : MaximizeScreenIcon}
              size={16}
              strokeWidth={2}
            />
          </button>
        {/if}
      </div>
    </div>
  </div>
</div>
