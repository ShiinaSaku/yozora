/**
 * Cross-platform System Media Session & single-active-player coordination.
 *
 * Bridges Yozora's theme and trailer players to OS-level media hubs
 * (macOS Now Playing / Control Center, iOS Lock Screen & Dynamic Island,
 * Android media notification, Windows SMTC, Chrome Media Hub) while ensuring
 * at most one player plays audio at a time on a page.
 */

export interface MediaArtworkSource {
  src: string
  sizes?: string
  type?: string
}

export interface SystemMediaMetadata {
  title: string
  artist: string
  album?: string
  artwork?: Array<string | MediaArtworkSource | null | undefined>
}

export interface SystemMediaHandlers {
  onPlay?: () => void
  onPause?: () => void
  onStop?: () => void
  onSeekBackward?: (offset?: number) => void
  onSeekForward?: (offset?: number) => void
  onSeekTo?: (time: number) => void
  onPreviousTrack?: () => void
  onNextTrack?: () => void
}

const PREEMPT_EVENT = "yozora:media-claim"
let activeOwnerId: string | null = null

/** Convert a relative `/...` path or URL string into a valid absolute HTTPS/HTTP URL. */
function resolveAbsoluteMediaUrl(src?: string | null): string | null {
  const trimmed = src?.trim()
  if (!trimmed) return null
  if (typeof window === "undefined") return trimmed

  try {
    const resolved = new URL(trimmed, window.location.origin)
    if (resolved.protocol === "http:" || resolved.protocol === "https:") {
      return resolved.href
    }
  } catch {
    return null
  }
  return null
}

function inferImageMimeType(url: string): string | undefined {
  const pathname = url.split("?")[0]?.toLowerCase() ?? ""
  if (pathname.endsWith(".avif")) return "image/avif"
  if (pathname.endsWith(".webp")) return "image/webp"
  if (pathname.endsWith(".png")) return "image/png"
  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) {
    return "image/jpeg"
  }
  return undefined
}

/**
 * Build a prioritized, deduplicated `MediaImage[]` list with absolute URLs and
 * Yozora's 512px/192px app icons as guaranteed system artwork fallbacks.
 */
function buildMediaArtwork(
  candidates: Array<string | MediaArtworkSource | null | undefined>
): MediaImage[] {
  const seen = new Set<string>()
  const artwork: MediaImage[] = []

  const add = (entry: string | MediaArtworkSource | null | undefined) => {
    if (!entry) return
    const rawSrc = typeof entry === "string" ? entry : entry.src
    const abs = resolveAbsoluteMediaUrl(rawSrc)
    if (!abs || seen.has(abs)) return
    seen.add(abs)

    const type =
      (typeof entry === "object" ? entry.type : undefined) ??
      inferImageMimeType(abs)
    const sizes = typeof entry === "object" ? entry.sizes : undefined

    artwork.push({
      src: abs,
      ...(sizes ? { sizes } : {}),
      ...(type ? { type } : {}),
    })
  }

  for (const candidate of candidates) {
    add(candidate)
  }

  // Only append Yozora favicons when no primary cover/thumbnail is available,
  // or without inflating `sizes` over a real anime cover so OS media cards show
  // the artwork first when present and cleanly show Yozora's icon otherwise.
  if (artwork.length === 0) {
    add({ src: "/favicon-512.png", sizes: "512x512", type: "image/png" })
    add({ src: "/favicon-192.png", sizes: "192x192", type: "image/png" })
    add({ src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" })
  }

  return artwork
}

/**
 * Notify any other active Yozora player on the page to pause before this
 * player starts audio playback. Returns an unsubscribe cleanup callback.
 */
function registerMediaPreemption(
  ownerId: string,
  onPreempt: () => void
): () => void {
  if (typeof window === "undefined") return () => {}

  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ ownerId?: string }>
    if (custom.detail?.ownerId && custom.detail.ownerId !== ownerId) {
      onPreempt()
    }
  }

  window.addEventListener(PREEMPT_EVENT, handler)
  return () => {
    window.removeEventListener(PREEMPT_EVENT, handler)
    if (activeOwnerId === ownerId) {
      activeOwnerId = null
    }
  }
}

function claimActiveMedia(ownerId: string): void {
  if (typeof window === "undefined") return
  activeOwnerId = ownerId
  window.dispatchEvent(new CustomEvent(PREEMPT_EVENT, { detail: { ownerId } }))
}

function hasMediaSession(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "mediaSession" in navigator &&
    typeof MediaMetadata !== "undefined"
  )
}

function applySystemMediaMetadata(
  ownerId: string,
  meta: SystemMediaMetadata
): void {
  if (!hasMediaSession()) return
  if (activeOwnerId && activeOwnerId !== ownerId) return

  try {
    const artwork = buildMediaArtwork(meta.artwork ?? [])
    navigator.mediaSession.metadata = new MediaMetadata({
      title: meta.title,
      artist: meta.artist,
      album: meta.album ?? "Yozora",
      artwork,
    })
  } catch {
    // Some locked-down webviews disallow MediaMetadata construction.
  }
}

const HANDLED_ACTIONS: MediaSessionAction[] = [
  "play",
  "pause",
  "stop",
  "seekbackward",
  "seekforward",
  "seekto",
  "previoustrack",
  "nexttrack",
]

let clearActiveHandlers: (() => void) | undefined

function bindSystemMediaHandlers(handlers: SystemMediaHandlers): () => void {
  if (!hasMediaSession()) return () => {}
  clearActiveHandlers?.()

  const setHandler = (
    action: MediaSessionAction,
    fn: MediaSessionActionHandler | null
  ) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn)
    } catch {
      // Unsupported action in this browser — ignore gracefully.
    }
  }

  setHandler("play", handlers.onPlay ? () => handlers.onPlay?.() : null)
  setHandler("pause", handlers.onPause ? () => handlers.onPause?.() : null)
  setHandler("stop", handlers.onStop ? () => handlers.onStop?.() : null)
  setHandler(
    "seekbackward",
    handlers.onSeekBackward
      ? (details) => handlers.onSeekBackward?.(details.seekOffset)
      : null
  )
  setHandler(
    "seekforward",
    handlers.onSeekForward
      ? (details) => handlers.onSeekForward?.(details.seekOffset)
      : null
  )
  setHandler(
    "seekto",
    handlers.onSeekTo
      ? (details) => {
          if (typeof details.seekTime === "number") {
            handlers.onSeekTo?.(details.seekTime)
          }
        }
      : null
  )
  setHandler(
    "previoustrack",
    handlers.onPreviousTrack ? () => handlers.onPreviousTrack?.() : null
  )
  setHandler(
    "nexttrack",
    handlers.onNextTrack ? () => handlers.onNextTrack?.() : null
  )

  function clear() {
    if (clearActiveHandlers !== clear) return
    for (const action of HANDLED_ACTIONS) setHandler(action, null)
    clearActiveHandlers = undefined
  }

  clearActiveHandlers = clear
  return clear
}

function setSystemPlaybackState(
  ownerId: string,
  state: MediaSessionPlaybackState
): void {
  if (!hasMediaSession()) return
  if (activeOwnerId && activeOwnerId !== ownerId) return

  try {
    navigator.mediaSession.playbackState = state
  } catch {
    // Ignore unsupported playbackState environments.
  }
}

function setSystemPositionState(
  ownerId: string,
  duration: number,
  position: number,
  playbackRate = 1
): void {
  if (!hasMediaSession()) return
  if (activeOwnerId && activeOwnerId !== ownerId) return
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !Number.isFinite(position) ||
    position < 0
  ) {
    return
  }

  try {
    navigator.mediaSession.setPositionState({
      duration,
      position: Math.min(position, duration),
      playbackRate:
        Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1,
    })
  } catch {
    // Ignore invalid position state errors during buffering/seek transitions.
  }
}

function releaseSystemMediaSession(ownerId: string): void {
  if (activeOwnerId && activeOwnerId !== ownerId) return
  activeOwnerId = null
  if (!hasMediaSession()) return

  try {
    navigator.mediaSession.playbackState = "none"
    navigator.mediaSession.metadata = null
  } catch {
    // Ignore cleanup errors.
  }
}

type SessionMedia = EventTarget &
  Pick<
    HTMLMediaElement,
    | "paused"
    | "ended"
    | "duration"
    | "currentTime"
    | "playbackRate"
    | "play"
    | "pause"
  >

/** Wire native media and Video.js adapters to the same OS controls. */
export function connectPlaybackSession(
  ownerId: string,
  media: SessionMedia,
  metadata: () => SystemMediaMetadata,
  queue: Pick<SystemMediaHandlers, "onPreviousTrack" | "onNextTrack"> = {}
): () => void {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  const stopPreempt = registerMediaPreemption(ownerId, () => media.pause())
  let unbindHandlers: (() => void) | undefined

  const syncPosition = () => {
    if (activeOwnerId !== ownerId) return
    setSystemPositionState(
      ownerId,
      media.duration,
      media.currentTime,
      media.playbackRate
    )
  }

  const seek = (time: number) => {
    if (!Number.isFinite(media.duration) || media.duration <= 0) return
    media.currentTime = Math.max(0, Math.min(media.duration, time))
    syncPosition()
  }

  const onPlaying = () => {
    if (activeOwnerId !== ownerId || !unbindHandlers) {
      claimActiveMedia(ownerId)
      unbindHandlers = bindSystemMediaHandlers({
        onPlay: () => void media.play().catch(() => {}),
        onPause: () => media.pause(),
        onStop: () => {
          media.pause()
          seek(0)
        },
        onSeekBackward: (seconds = 10) => seek(media.currentTime - seconds),
        onSeekForward: (seconds = 10) => seek(media.currentTime + seconds),
        onSeekTo: seek,
        ...queue,
      })
    }
    applySystemMediaMetadata(ownerId, metadata())
    setSystemPlaybackState(ownerId, "playing")
    syncPosition()
  }

  const onPause = () => {
    if (activeOwnerId === ownerId) setSystemPlaybackState(ownerId, "paused")
  }

  media.addEventListener("playing", onPlaying, options)
  for (const event of ["pause", "ended", "error"]) {
    media.addEventListener(event, onPause, options)
  }
  for (const event of [
    "timeupdate",
    "durationchange",
    "ratechange",
    "seeked",
  ]) {
    media.addEventListener(event, syncPosition, options)
  }
  if (!media.paused && !media.ended) onPlaying()

  return () => {
    controller.abort()
    unbindHandlers?.()
    if (activeOwnerId === ownerId) releaseSystemMediaSession(ownerId)
    stopPreempt()
  }
}
