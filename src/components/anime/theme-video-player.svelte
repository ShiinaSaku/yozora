<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Cancel01Icon,
    HeadphonesIcon,
    NextIcon,
    PreviousIcon,
    Video01Icon,
  } from "@hugeicons/core-free-icons"
  import Image from "@/components/ui/image.svelte"
  import VideoPlayer from "@/components/ui/video-player.svelte"
  import { pickBestThemeVideo } from "@/lib/themes/quality"
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import type { AnimeTheme } from "@/lib/types/anime"

  let {
    activeTheme,
    videoUrl,
    fallbackVideoUrls = [],
    audioUrl,
    animeCover,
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

  let audioOnly = $state(false)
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
  class="relative w-full overflow-hidden rounded-3xl border border-black/10 bg-zinc-950 shadow-2xl ring-1 ring-black/5 select-none dark:border-white/10 dark:ring-white/5"
  data-slot="theme-video-player"
>
  <!-- Opaque header bar keeps top rounded corners crisp against light surfaces. -->
  <div
    class="flex items-center justify-between gap-3 border-b border-white/10 bg-zinc-950 px-3.5 py-3 sm:px-5"
  >
    <div class="flex min-w-0 items-center gap-3">
      <div
        class="relative size-10 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900 shadow-md"
        data-slot="g2-surface"
      >
        <Image src={animeCover} alt={title} fill sizes="40px" variant="thumb" />
      </div>
      <div class="flex min-w-0 flex-col gap-0.5">
        <div class="flex min-w-0 items-center gap-2">
          <span class="truncate text-sm font-bold text-white">
            {title}
          </span>
          <Badge variant="tag" class="shrink-0">
            {codeLabel}
          </Badge>
          {#if bestResolution}
            <Badge
              variant="outline"
              class="shrink-0 border-white/15 bg-white/5 font-mono text-[10px] text-zinc-200"
            >
              {bestResolution}p
            </Badge>
          {/if}
        </div>
        <span class="truncate text-xs font-medium text-zinc-400">
          {artist}
        </span>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {#if onPlayPrev}
        <Button
          variant="glass-dark"
          size="icon-sm"
          class="rounded-xl"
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
          variant="glass-dark"
          size="icon-sm"
          class="rounded-xl"
          data-slot="g2-surface"
          onclick={onPlayNext}
          disabled={!hasNext}
          aria-label="Next theme"
        >
          <HugeiconsIcon icon={NextIcon} size={15} strokeWidth={2} />
        </Button>
      {/if}

      <Button
        variant={audioOnly ? "secondary" : "glass-dark"}
        size="icon-sm"
        class="rounded-xl"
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
          variant="glass-dark"
          size="icon-sm"
          class="rounded-xl"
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
    {hasNext}
    {hasPrev}
    {onPlayNext}
    {onPlayPrev}
    {onPlayingChange}
    onEnded={() => onPlayNext?.()}
  />
</div>
