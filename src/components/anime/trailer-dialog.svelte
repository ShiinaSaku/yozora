<script lang="ts">
  import YouTubePlayer from "@/lib/components/ui/youtube-video-player.svelte"
  import type { AnimeTrailer } from "@/lib/types/anime"

  let {
    trailer,
    title,
    cover,
    open,
    onOpenChange,
  }: {
    trailer: AnimeTrailer | null | undefined
    title: string
    cover?: string
    open: boolean
    onOpenChange: (open: boolean) => void
  } = $props()

  const fallbackThumbnail = $derived(
    trailer?.thumbnail ||
      (trailer?.id
        ? `https://img.youtube.com/vi/${trailer.id}/maxresdefault.jpg`
        : "")
  )
</script>

{#if open && trailer?.id}
  <YouTubePlayer
    videoId={trailer.id}
    title={`${title} — Official Trailer`}
    album={title}
    customThumbnail={fallbackThumbnail}
    fallbackArtwork={cover ? [cover] : []}
    defaultExpanded={true}
    autoPlay={true}
    onClose={() => onOpenChange(false)}
  />
{/if}
