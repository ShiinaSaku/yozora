<script lang="ts">
  import { VideoPlayer } from "svelte-video-player"
  import { cn } from "@/lib/utils"

  // `color` paints the control pills, the centre play button, the progress
  // fill and the thumb, so it stays light; `iconColor` must contrast with it or
  // the icons disappear into the pills (white on white).
  let {
    src,
    poster,
    autoplay = false,
    loop = false,
    class: className,
    onPlayingChange,
    onEnded,
  }: {
    src: string
    poster?: string
    autoplay?: boolean
    loop?: boolean
    class?: string
    onPlayingChange?: (playing: boolean) => void
    onEnded?: () => void
  } = $props()

  let container = $state<HTMLDivElement | null>(null)
  // Deliberately not `$state`: this is a DOM handle, not render data.
  let video: HTMLVideoElement | null = null

  function report() {
    onPlayingChange?.(Boolean(video && !video.paused && !video.ended))
  }

  export function togglePaused() {
    if (!video) return
    if (video.paused || video.ended) {
      void video.play().catch(() => {})
    } else {
      video.pause()
    }
  }

  $effect(() => {
    if (!container) return

    // svelte-video-player owns the <video> element; observe it for the two
    // events it does not re-expose (playing state + end of stream).
    const el = container.querySelector("video")
    if (!el) return
    video = el

    const onPlay = () => report()
    const onPause = () => report()
    const onEndedEvent = () => {
      report()
      onEnded?.()
    }

    el.addEventListener("play", onPlay)
    el.addEventListener("pause", onPause)
    el.addEventListener("ended", onEndedEvent)
    report()

    return () => {
      el.removeEventListener("play", onPlay)
      el.removeEventListener("pause", onPause)
      el.removeEventListener("ended", onEndedEvent)
      video = null
    }
  })
</script>

<div bind:this={container} class={cn("overflow-hidden", className)}>
  <VideoPlayer
    source={src}
    poster={poster ?? ""}
    {autoplay}
    {loop}
    width={16}
    height={9}
    controlsHeight="52px"
    trackHeight="4px"
    thumbSize="13px"
    centerIconSize="64px"
    playerBgColor="#09090b"
    color="#fafafa"
    focusColor="#fafafa"
    barsBgColor="rgba(255,255,255,0.28)"
    iconColor="#0b0b0f"
    borderRadius="0px"
    buttonBorderRadius="9999px"
    skipSeconds={10}
    playbackRateControl
    timeDisplay
  />
</div>
