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
    controlsTone = "light",
  }: {
    src: string
    poster?: string
    autoplay?: boolean
    loop?: boolean
    class?: string
    onPlayingChange?: (playing: boolean) => void
    onEnded?: () => void
    /**
     * `light` = white control pills with dark icons (default, matches the
     * player card). `dark` = dark glass pills with light icons, for very bright
     * video and dark page chrome.
     */
    controlsTone?: "light" | "dark"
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

<div
  bind:this={container}
  class={cn("svp-shell relative overflow-hidden", className)}
  data-tone={controlsTone}
>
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
    iconColor={controlsTone === "dark" ? "#fafafa" : "#0b0b0f"}
    borderRadius="0px"
    buttonBorderRadius="9999px"
    skipSeconds={10}
    playbackRateControl
    timeDisplay
  />
</div>

<style>
  /* The library ships a faint 52px gradient that ends on a hard line against
     bright frames. Replace the control-bar background with a taller scrim that
     paints inside the controls' stacking context (so it sits under the pills,
     above the video) and fades out gradually. */
  .svp-shell :global(.controls) {
    background: none !important;
  }

  .svp-shell :global(.controls)::before {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 160px;
    pointer-events: none;
    z-index: -1;
    background: linear-gradient(
      to top,
      rgb(0 0 0 / 0.82),
      rgb(0 0 0 / 0.4) 55%,
      transparent
    );
  }

  /* Dark chrome variant: dark glass pills, light icons, light progress. */
  .svp-shell[data-tone="dark"] :global(.button),
  .svp-shell[data-tone="dark"] :global(.player-icon) {
    background-color: rgb(9 9 11 / 0.72) !important;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.35);
  }
</style>
