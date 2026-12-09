<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Cancel01Icon,
    HeadphonesIcon,
    NextIcon,
    PreviousIcon,
    RepeatIcon,
    Video01Icon,
  } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import VideoPlayer from "@/components/ui/video-player.svelte"
  import { pickBestThemeVideo } from "@/lib/themes/quality"
  import { Button } from "@/lib/components/ui/button"
  import type { AnimeTheme } from "@/lib/types/anime"

  let {
    activeTheme,
    videoUrl,
    fallbackVideoUrls = [],
    audioUrl,
    animeCover,
    animeCoverAvifSrcSet,
    animeCoverWebpSrcSet,
    animeArtwork = [],
    animeTitle,
    onClose,
    allowClose = true,
    onPlayNext,
    onPlayPrev,
    hasNext = false,
    hasPrev = false,
    onPlayingChange,
  }: {
    activeTheme: AnimeTheme
    videoUrl: string
    fallbackVideoUrls?: string[]
    audioUrl?: string
    animeCover: string
    animeCoverAvifSrcSet?: string
    animeCoverWebpSrcSet?: string
    animeArtwork?: string[]
    animeTitle: string
    onClose?: () => void
    allowClose?: boolean
    onPlayNext?: () => void
    onPlayPrev?: () => void
    hasNext?: boolean
    hasPrev?: boolean
    onPlayingChange?: (playing: boolean) => void
  } = $props()

  const headerControl =
    "size-11 rounded-xl text-muted-foreground hover:text-foreground aria-pressed:border-primary/30 aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:size-9 pointer-coarse:sm:size-11"

  let audioOnly = $state(false)
  let loop = $state(false)
  let player = $state<{ togglePaused: () => void } | null>(null)

  const title = $derived(
    activeTheme.title || `${activeTheme.type} ${activeTheme.sequence || 1}`
  )
  const codeLabel = $derived(`${activeTheme.type}${activeTheme.sequence || 1}`)
  const artist = $derived(
    activeTheme.artists.length > 0 ? activeTheme.artists.join(", ") : animeTitle
  )
  const artworkList = $derived(
    animeArtwork.length > 0 ? animeArtwork : [animeCover]
  )

  const bestResolution = $derived(
    pickBestThemeVideo(
      activeTheme.entries.flatMap((entry) => [
        ...(entry.videos ?? []),
        ...(entry.video ? [entry.video] : []),
      ])
    )?.resolution ?? null
  )

  export function togglePaused() {
    player?.togglePaused()
  }
</script>

<div
  class="w-full overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-sm"
  data-slot="theme-video-player"
>
  <div
    class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-card px-3 py-2 sm:gap-4 sm:px-4 sm:py-2.5"
  >
    <div class="flex min-w-0 items-center gap-3">
      <div
        class="relative hidden size-10 shrink-0 overflow-hidden rounded-xl border border-border bg-muted sm:block"
        data-slot="g2-surface"
      >
        <Image
          src={animeCover}
          avifSrcSet={animeCoverAvifSrcSet}
          webpSrcSet={animeCoverWebpSrcSet}
          alt=""
          fill
          sizes="40px"
          variant="thumb"
        />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          class="min-w-0 truncate font-heading text-sm font-semibold tracking-tight sm:text-base"
        >
          {title}
        </span>
        <div
          class="hidden min-w-0 items-center gap-2 text-xs text-muted-foreground sm:flex"
        >
          <span class="shrink-0 font-numeric font-semibold text-primary">
            {codeLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span class="min-w-0 truncate">{artist}</span>
          {#if bestResolution}
            <span aria-hidden="true">·</span>
            <span class="shrink-0 font-numeric tabular-nums">
              {bestResolution}p
            </span>
          {/if}
        </div>
      </div>
    </div>

    <div
      class="grid auto-cols-[2.75rem] grid-flow-col items-center gap-1 sm:auto-cols-[2.25rem] pointer-coarse:sm:auto-cols-[2.75rem]"
    >
      {#if onPlayPrev}
        <Button
          variant="ghost"
          size="icon-sm"
          class={headerControl}
          data-slot="g2-surface"
          onclick={onPlayPrev}
          disabled={!hasPrev}
          aria-label="Previous theme"
        >
          <HugeiconsIcon icon={PreviousIcon} size={15} strokeWidth={2} />
        </Button>
      {/if}
      {#if onPlayNext}
        <Button
          variant="ghost"
          size="icon-sm"
          class={headerControl}
          data-slot="g2-surface"
          onclick={onPlayNext}
          disabled={!hasNext}
          aria-label="Next theme"
        >
          <HugeiconsIcon icon={NextIcon} size={15} strokeWidth={2} />
        </Button>
      {/if}

      <Button
        variant="ghost"
        size="icon-sm"
        class={headerControl}
        data-slot="g2-surface"
        onclick={() => (loop = !loop)}
        aria-label="Repeat theme"
        aria-pressed={loop}
        title="Repeat theme"
      >
        <HugeiconsIcon icon={RepeatIcon} size={15} strokeWidth={2} />
      </Button>

      <Button
        variant="ghost"
        size="icon-sm"
        class={headerControl}
        data-slot="g2-surface"
        onclick={() => (audioOnly = !audioOnly)}
        aria-label={audioOnly ? "Switch to video mode" : "Switch to audio only"}
        aria-pressed={audioOnly}
        title={audioOnly ? "Switch to video mode" : "Switch to audio only"}
      >
        <HugeiconsIcon
          icon={audioOnly ? Video01Icon : HeadphonesIcon}
          size={15}
          strokeWidth={2}
        />
      </Button>

      {#if allowClose && onClose}
        <Button
          variant="ghost"
          size="icon-sm"
          class={headerControl}
          data-slot="g2-surface"
          onclick={onClose}
          aria-label="Close theme player"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2.2} />
        </Button>
      {/if}
    </div>
  </div>

  <VideoPlayer
    bind:this={player}
    src={videoUrl}
    fallbackSources={fallbackVideoUrls}
    audioSrc={audioUrl}
    poster={animeArtwork[0] ?? animeCover}
    mode={audioOnly ? "audio" : "video"}
    {title}
    {artist}
    album={`${animeTitle} · ${codeLabel}`}
    artwork={artworkList}
    autoplay
    {loop}
    onPlayNext={hasNext ? onPlayNext : undefined}
    onPlayPrev={hasPrev ? onPlayPrev : undefined}
    {onPlayingChange}
    onEnded={() => onPlayNext?.()}
  />
</div>
