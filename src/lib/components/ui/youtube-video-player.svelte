<script lang="ts">
  import "@videojs/html/video/player"
  import "@videojs/html/video/neutral-skin"
  import "@videojs/html/media/youtube-video"
  import { parseYouTubeVideoId } from "@videojs/youtube-video"
  import { onMount, tick } from "svelte"
  import Image from "@/components/ui/image.svelte"
  import { Button } from "@/lib/components/ui/button"
  import { connectPlaybackSession } from "@/lib/media-session"
  import { cn } from "@/lib/utils"

  let {
    videoId,
    title,
    album,
    defaultExpanded = false,
    customThumbnail,
    fallbackArtwork = [],
    autoPlay = false,
    className,
    onClose,
  }: {
    videoId: string
    title?: string
    album?: string
    defaultExpanded?: boolean
    customThumbnail?: string
    fallbackArtwork?: string[]
    autoPlay?: boolean
    className?: string
    onClose?: () => void
  } = $props()

  const ownerId = $props.id()
  const id = $derived(parseYouTubeVideoId(videoId) ?? undefined)
  const embedUrl = $derived(
    id && `https://www.youtube-nocookie.com/embed/${id}`
  )
  const youtubeSource = $derived(
    embedUrl && typeof window !== "undefined"
      ? {
          src: embedUrl,
          engine: { youtube: { origin: window.location.origin } },
        }
      : undefined
  )
  const watchUrl = $derived(id && `https://www.youtube.com/watch?v=${id}`)
  const thumbnails = $derived([
    ...new Set(
      [
        customThumbnail,
        id && `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        ...fallbackArtwork,
      ].filter((url): url is string => Boolean(url))
    ),
  ])

  let thumbStep = $state<{ id: string | undefined; index: number }>()
  const thumbIndex = $derived(
    thumbStep && thumbStep.id === id ? thumbStep.index : 0
  )
  const thumbnail = $derived(thumbnails[thumbIndex])
  let expanded = $state(false)
  let dialog = $state<HTMLDialogElement>()
  let cinemaButton = $state<HTMLElement | null>(null)
  let media = $state<HTMLElementTagNameMap["youtube-video"]>()
  let failedUrl = $state<string>()
  let retryCount = $state(0)
  const failed = $derived(!embedUrl || embedUrl === failedUrl)

  function advanceThumbnail() {
    thumbStep = { id, index: thumbIndex + 1 }
  }

  function expand() {
    if (!dialog) return
    if (dialog.open) dialog.close()
    dialog.showModal()
    expanded = true
    cinemaButton?.focus()
  }

  function collapse() {
    if (!dialog || !expanded) return
    dialog.close()
    expanded = false
    if (defaultExpanded) {
      media?.pause()
      onClose?.()
    } else {
      dialog.show()
      cinemaButton?.focus()
    }
  }

  onMount(() => {
    if (!defaultExpanded) return
    // Wait for the initial `open` binding before promoting the dialog.
    void tick().then(() => {
      if (dialog?.isConnected) expand()
    })
  })

  $effect(() => {
    const element = media
    const url = embedUrl
    if (!element || !url) return
    const onError = () => {
      if (media === element) failedUrl = url
    }
    element.addEventListener("error", onError)
    const disconnect = connectPlaybackSession(ownerId, element, () => ({
      title: title || "Official trailer",
      artist: "YouTube · Official Trailer",
      album: album || title,
      artwork: thumbnails,
    }))
    if (element.error) onError()

    return () => {
      element.removeEventListener("error", onError)
      disconnect()
    }
  })
</script>

<div class={cn(!defaultExpanded && "w-full", className)}>
  {#if expanded && !defaultExpanded}
    <div class="aspect-video" aria-hidden="true"></div>
  {/if}
  <dialog
    bind:this={dialog}
    open={expanded || !defaultExpanded}
    role={expanded || defaultExpanded ? undefined : "region"}
    aria-label={title || "Official trailer"}
    data-slot="youtube-video-player"
    class="yozora-media trailer m-0 w-full overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 text-white"
    oncancel={(event) => {
      event.preventDefault()
      collapse()
    }}
  >
    <div class="flex flex-wrap items-center justify-end gap-2 p-2">
      {#if watchUrl}
        <Button
          variant="glass-dark"
          size="lg"
          class="min-h-11"
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch on YouTube
        </Button>
      {/if}
      <Button
        bind:ref={cinemaButton}
        variant="glass-dark"
        size="lg"
        class="min-h-11"
        onclick={() => (expanded ? collapse() : expand())}
      >
        {expanded
          ? defaultExpanded
            ? "Close trailer"
            : "Exit cinema"
          : "Cinema mode"}
      </Button>
    </div>
    {#if failed}
      <div
        class="grid aspect-video min-h-60 place-content-center gap-3 overflow-y-auto p-4 text-center sm:min-h-0"
      >
        <p role="alert" class="text-sm font-semibold">Trailer unavailable</p>
        {#if embedUrl}
          <p class="text-xs text-zinc-400">
            Try again or watch directly on YouTube.
          </p>
          <Button
            class="mx-auto min-h-11"
            size="lg"
            onclick={() => {
              failedUrl = undefined
              retryCount += 1
            }}
          >
            Retry
          </Button>
        {/if}
      </div>
    {:else}
      {#key `${embedUrl}:${retryCount}`}
        <video-player class="block w-full">
          <video-neutral-skin class="block aspect-video w-full">
            {#if thumbnail}
              {#key thumbnail}
                <div slot="poster" class="relative size-full bg-zinc-900">
                  <Image
                    src={thumbnail}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 1024px, 100vw"
                    onerror={advanceThumbnail}
                    onload={(event) => {
                      const image = event.currentTarget
                      if (
                        image instanceof HTMLImageElement &&
                        image.naturalWidth <= 120 &&
                        new URL(image.src).hostname.endsWith(".ytimg.com")
                      )
                        advanceThumbnail()
                    }}
                  />
                </div>
              {/key}
            {/if}
            <youtube-video
              bind:this={media}
              preload="none"
              autoplay={autoPlay || retryCount > 0}
              source={youtubeSource}
            ></youtube-video>
          </video-neutral-skin>
        </video-player>
      {/key}
    {/if}
  </dialog>
</div>

<style>
  /* A non-modal dialog is positioned out of flow by the browser by default. */
  .trailer[open]:not(:modal) {
    position: static;
  }

  .trailer:modal {
    width: min(
      calc(100% - 1.5rem),
      64rem,
      max(17rem, calc((100dvh - 7rem) * 16 / 9))
    );
    max-height: calc(100dvh - 1.5rem);
    margin: auto;
    overflow: auto;
    overscroll-behavior: contain;
  }

  .trailer::backdrop {
    background: rgb(0 0 0 / 85%);
  }
</style>
