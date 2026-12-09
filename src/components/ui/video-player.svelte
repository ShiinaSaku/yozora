<script lang="ts">
  import "@videojs/html/audio/player"
  import "@videojs/html/audio/neutral-skin"
  import "@videojs/html/video/player"
  import "@videojs/html/video/neutral-skin"
  import { untrack } from "svelte"
  import Image from "@/components/ui/image.svelte"
  import { Button } from "@/lib/components/ui/button"
  import {
    connectPlaybackSession,
    type MediaArtworkSource,
  } from "@/lib/media-session"

  let {
    src,
    fallbackSources = [],
    audioSrc,
    poster,
    autoplay = false,
    loop = false,
    mode = "video",
    title,
    artist,
    album,
    artwork = [],
    onPlayNext,
    onPlayPrev,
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
    onPlayNext?: () => void
    onPlayPrev?: () => void
    onPlayingChange?: (playing: boolean) => void
    onEnded?: () => void
  } = $props()

  const ownerId = $props.id()
  let media = $state<HTMLMediaElement | null>(null)
  const sources = $derived([
    ...new Set(
      (mode === "audio"
        ? [audioSrc, src, ...fallbackSources]
        : [src, ...fallbackSources, audioSrc]
      )
        .map((url) => url?.trim())
        .filter((url): url is string => Boolean(url))
    ),
  ])
  const playlistKey = $derived(JSON.stringify([mode, sources]))
  let attempt = $state<{ key: string; index: number; retry: number }>()
  const index = $derived(attempt?.key === playlistKey ? attempt.index : 0)
  const retryCount = $derived(attempt?.key === playlistKey ? attempt.retry : 0)
  const activeSrc = $derived(sources[index])
  const audioFile = $derived(activeSrc === audioSrc?.trim())
  const audioLayout = $derived(mode === "audio" || audioFile)
  let volume = 1
  let muted = false
  let playbackRate = 1

  function retry() {
    attempt = { key: playlistKey, index: 0, retry: retryCount + 1 }
  }

  export function togglePaused() {
    if (!activeSrc) {
      retry()
    } else if (media?.paused) {
      void media.play().catch(() => {})
    } else {
      media?.pause()
    }
  }

  $effect(() => {
    const element = media
    const key = playlistKey
    const sourceIndex = index
    const revision = retryCount
    if (!element) return

    const controller = new AbortController()
    const options = { signal: controller.signal }
    const advance = () => {
      if (
        media !== element ||
        playlistKey !== key ||
        index !== sourceIndex ||
        retryCount !== revision
      )
        return
      onPlayingChange?.(false)
      attempt = { key, index: sourceIndex + 1, retry: revision }
    }
    const restoreSettings = () => {
      element.volume = volume
      element.muted = muted
      element.playbackRate = playbackRate
    }
    restoreSettings()
    const disconnect = untrack(() =>
      connectPlaybackSession(
        ownerId,
        element,
        () => ({
          title: title || "Anime theme",
          artist: artist || album || "Yozora",
          album,
          artwork: [...artwork, poster],
        }),
        {
          onPreviousTrack: onPlayPrev ? () => onPlayPrev?.() : undefined,
          onNextTrack: onPlayNext ? () => onPlayNext?.() : undefined,
        }
      )
    )

    element.addEventListener("error", advance, options)
    element.addEventListener("playing", () => onPlayingChange?.(true), options)
    element.addEventListener("pause", () => onPlayingChange?.(false), options)
    element.addEventListener(
      "ended",
      () => {
        onPlayingChange?.(false)
        if (!loop) onEnded?.()
      },
      options
    )
    element.addEventListener(
      "volumechange",
      () => {
        volume = element.volume
        muted = element.muted
      },
      options
    )
    element.addEventListener(
      "ratechange",
      () => {
        playbackRate = element.playbackRate
      },
      options
    )

    untrack(() => {
      if (element.error) advance()
      else if (!element.paused && !element.ended) onPlayingChange?.(true)
    })

    return () => {
      controller.abort()
      disconnect()
      element.pause()
    }
  })
</script>

{#snippet mediaElement(source: string)}
  {#if audioFile}
    <audio
      bind:this={media}
      src={source}
      {loop}
      autoplay={autoplay || retryCount > 0}
      preload="metadata"
    ></audio>
  {:else}
    <!-- svelte-ignore a11y_media_has_caption (The catalog does not supply caption tracks.) -->
    <video
      bind:this={media}
      src={source}
      poster={audioLayout ? undefined : poster}
      {loop}
      playsinline
      autoplay={autoplay || retryCount > 0}
      preload="metadata"
      class={audioLayout ? "hidden" : undefined}
    ></video>
  {/if}
{/snippet}

<div
  data-slot="video-player"
  class="yozora-media w-full bg-zinc-950 text-white"
  role="region"
  aria-label={title ? `Media player: ${title}` : "Media player"}
>
  {#if !activeSrc}
    <div
      class="grid aspect-video min-h-60 place-content-center gap-3 overflow-y-auto p-4 text-center sm:min-h-0"
    >
      <p role="alert" class="text-sm font-semibold">Stream unavailable</p>
      <p class="text-xs text-zinc-400">Try again or open the direct file.</p>
      <div class="flex flex-wrap justify-center gap-2">
        <Button onclick={retry} size="lg" class="min-h-11">Retry</Button>
        {#if sources[0]}
          <Button
            variant="outline"
            size="lg"
            class="min-h-11"
            href={sources[0]}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open direct stream
          </Button>
        {/if}
      </div>
    </div>
  {:else}
    {#key JSON.stringify([playlistKey, index, retryCount])}
      {#if audioLayout}
        <div
          class="grid min-h-36 place-items-center bg-zinc-900 px-4 py-5"
          data-slot="theme-player-audio-mode"
        >
          <div
            class="relative size-24 overflow-hidden rounded-xl bg-zinc-950 sm:size-36"
          >
            <Image
              src={poster || "/favicon-512.png"}
              alt=""
              fill
              sizes="(min-width: 640px) 144px, 96px"
            />
          </div>
        </div>
        <audio-player class="block w-full [color-scheme:dark]">
          <audio-neutral-skin class="block w-full">
            {@render mediaElement(activeSrc)}
          </audio-neutral-skin>
        </audio-player>
      {:else}
        <video-player class="block w-full">
          <video-neutral-skin class="block aspect-video w-full">
            {@render mediaElement(activeSrc)}
          </video-neutral-skin>
        </video-player>
      {/if}
    {/key}
  {/if}
</div>
