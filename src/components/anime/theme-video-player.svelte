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
  import { Badge } from "@/lib/components/ui/badge"
  import { Button } from "@/lib/components/ui/button"
  import { cn } from "@/lib/utils"
  import type { AnimeTheme } from "@/lib/types/anime"

  let {
    activeTheme,
    videoUrl,
    animeCover,
    animeTitle,
    onClose,
    onPlayNext,
    onPlayPrev,
    hasNext = false,
    hasPrev = false,
    onPlayingChange,
  }: {
    activeTheme: AnimeTheme
    videoUrl: string
    animeCover: string
    animeTitle: string
    onClose: () => void
    onPlayNext?: () => void
    onPlayPrev?: () => void
    hasNext?: boolean
    hasPrev?: boolean
    onPlayingChange?: (playing: boolean) => void
  } = $props()

  let audioOnly = $state(false)
  let isPlaying = $state(false)
  let player = $state<{ togglePaused: () => void } | null>(null)

  const title = $derived(
    activeTheme.title || `${activeTheme.type} ${activeTheme.sequence || 1}`
  )
  const artist = $derived(
    activeTheme.artists.length > 0 ? activeTheme.artists.join(", ") : animeTitle
  )
</script>

<div
  class="relative w-full overflow-hidden rounded-3xl border border-black/10 bg-zinc-950 shadow-2xl ring-1 ring-black/5 select-none dark:border-white/10 dark:ring-white/5"
  data-slot="theme-video-player"
>
  <!-- Opaque header: a translucent backdrop-blur bar samples the light page
       behind the rounded clip and leaves a pale halo on the corners. -->
  <div
    class="flex items-center justify-between gap-3 border-b border-white/10 bg-zinc-950 px-4 py-3 sm:px-6"
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <div
        class="relative size-10 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900 shadow-md"
      >
        <Image src={animeCover} alt={title} fill sizes="40px" variant="thumb" />
      </div>
      <div class="flex min-w-0 flex-col gap-0.5">
        <div class="flex items-center gap-2">
          <span
            class="max-w-44 truncate text-sm font-bold text-white sm:max-w-md"
          >
            {title}
          </span>
          <Badge variant="tag">
            {activeTheme.type}{activeTheme.sequence || 1}
          </Badge>
        </div>
        <span
          class="max-w-44 truncate text-xs font-medium text-zinc-400 sm:max-w-md"
        >
          {artist}
        </span>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      {#if onPlayPrev}
        <Button
          variant="glass-dark"
          size="icon-sm"
          onclick={onPlayPrev}
          disabled={!hasPrev}
          aria-label="Previous theme"
        >
          <HugeiconsIcon icon={PreviousIcon} size={16} strokeWidth={2} />
        </Button>
      {/if}
      {#if onPlayNext}
        <Button
          variant="glass-dark"
          size="icon-sm"
          onclick={onPlayNext}
          disabled={!hasNext}
          aria-label="Next theme"
        >
          <HugeiconsIcon icon={NextIcon} size={16} strokeWidth={2} />
        </Button>
      {/if}

      <Button
        variant={audioOnly ? "secondary" : "glass-dark"}
        size="icon-sm"
        onclick={() => (audioOnly = !audioOnly)}
        aria-label={audioOnly ? "Switch to video mode" : "Switch to audio only"}
        title={audioOnly ? "Switch to video mode" : "Switch to audio only"}
      >
        <HugeiconsIcon
          icon={audioOnly ? Video01Icon : HeadphonesIcon}
          size={15}
          strokeWidth={2}
        />
      </Button>

      <Button
        variant="glass-dark"
        size="icon-sm"
        onclick={onClose}
        aria-label="Close theme player"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2.2} />
      </Button>
    </div>
  </div>

  <div class="relative">
    <div class={cn(audioOnly && "pointer-events-none opacity-0")}>
      <VideoPlayer
        bind:this={player}
        src={videoUrl}
        autoplay
        onPlayingChange={(playing) => {
          isPlaying = playing
          onPlayingChange?.(playing)
        }}
        onEnded={() => onPlayNext?.()}
      />
    </div>

    {#if audioOnly}
      <div
        class="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-zinc-950 px-6 py-12"
        data-slot="theme-player-audio-mode"
      >
        <button
          type="button"
          onclick={() => player?.togglePaused()}
          aria-label={isPlaying ? "Pause" : "Play"}
          class="relative size-40 cursor-pointer rounded-full border border-white/20 bg-zinc-950 p-2.5 shadow-2xl ring-2 ring-white/10 transition-transform active:scale-95 sm:size-48"
        >
          <span
            class={cn(
              "flex size-full items-center justify-center rounded-full",
              isPlaying && "animate-spin-slow"
            )}
          >
            <span
              class="relative size-20 overflow-hidden rounded-full border-2 border-zinc-900 shadow-2xl sm:size-24"
            >
              <Image src={animeCover} alt="" fill />
            </span>
          </span>
        </button>

        <div class="flex flex-col items-center gap-1 text-center">
          <span
            class="max-w-xs truncate text-base font-bold text-white sm:max-w-md"
          >
            {title}
          </span>
          <span class="text-xs font-medium text-zinc-400">{artist}</span>
        </div>
      </div>
    {/if}
  </div>
</div>
