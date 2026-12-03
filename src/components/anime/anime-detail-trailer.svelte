<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Video02Icon } from "@hugeicons/core-free-icons"
  import { Card } from "@/lib/components/ui/card"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import YouTubePlayer from "@/lib/components/ui/youtube-video-player.svelte"
  import type { AnimeTrailer } from "@/lib/types/anime"

  let {
    trailer,
    title,
    cover,
  }: {
    trailer?: AnimeTrailer | null
    title: string
    cover?: string
    onOpenCinema?: () => void
  } = $props()

  const fallbackThumbnail = $derived(
    trailer?.thumbnail ||
      (trailer?.id
        ? `https://img.youtube.com/vi/${trailer.id}/maxresdefault.jpg`
        : "")
  )
</script>

{#if trailer?.id}
  <Card id="trailer" variant="large" size="none" class="relative scroll-mt-20">
    <div
      class="flex flex-row items-center justify-between border-b border-border/40 px-4 pt-5 pb-4 sm:px-6 sm:pt-6"
    >
      <h3 class="flex items-center gap-2.5 text-lg font-bold tracking-tight">
        <div
          class="flex size-8 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-500"
          data-slot="g2-surface"
        >
          <HugeiconsIcon icon={Video02Icon} size={18} strokeWidth={2} />
        </div>
        <span>Official Promotional Trailer</span>
      </h3>

      <div
        class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
      >
        <BrandIcon name="youtube" class="size-4 text-red-500" />
        <span class="hidden sm:inline">YouTube Stream</span>
      </div>
    </div>

    <div class="p-3 sm:p-5">
      <YouTubePlayer
        videoId={trailer.id}
        title={`${title} — Official Trailer`}
        album={title}
        customThumbnail={fallbackThumbnail}
        fallbackArtwork={cover ? [cover] : []}
        className="w-full"
      />
    </div>
  </Card>
{/if}
