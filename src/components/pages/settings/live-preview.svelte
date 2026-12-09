<script lang="ts">
  import { Badge } from "@/lib/components/ui/badge"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import Image from "@/components/ui/image.svelte"
  import MarkdownRenderer from "@/components/ui/markdown-renderer.svelte"
  import { renderMarkdown } from "@/lib/markdown"
  import type { ProfileState } from "./types"

  let { form }: { form: ProfileState } = $props()

  let bioPreviewHtml = $state("")

  $effect(() => {
    const source = form.bio.trim()
    if (!source) {
      bioPreviewHtml = ""
      return
    }
    let active = true
    const timer = setTimeout(() => {
      void renderMarkdown(source).then((html) => {
        if (active) bioPreviewHtml = html
      })
    }, 150)
    return () => {
      active = false
      clearTimeout(timer)
    }
  })
</script>

<Card>
  <CardHeader>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <CardTitle>Live Preview</CardTitle>
        <CardDescription>
          A quick look at what visitors see on your public profile, including
          your bio’s Markdown and artwork.
        </CardDescription>
      </div>
      <Badge variant={form.isPublic ? "secondary" : "outline"}>
        {form.isPublic ? "Public" : "Private"}
      </Badge>
    </div>
  </CardHeader>

  <CardContent>
    <div
      class="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs"
    >
      <div class="relative h-24 overflow-hidden bg-muted sm:h-32">
        {#if form.bannerUrl}
          <Image
            src={form.bannerUrl}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, 640px"
            class="object-cover object-center"
          />
        {:else}
          <div
            class="size-full bg-linear-to-br from-primary/30 via-accent/50 to-secondary"
          ></div>
        {/if}
        <div
          class="absolute inset-0 bg-linear-to-t from-card via-card/20 to-transparent"
        ></div>
      </div>

      <div class="-mt-8 flex items-end gap-3 px-4 pb-4 sm:px-5">
        <div
          class="relative size-16 shrink-0 overflow-hidden rounded-2xl border-4 border-card bg-muted shadow-md"
        >
          {#if form.avatarUrl}
            <Image
              src={form.avatarUrl}
              alt={form.displayName || "Avatar preview"}
              fill
              unoptimized
              sizes="64px"
              class="object-cover"
            />
          {:else}
            <div
              class="flex size-full items-center justify-center bg-primary/10 text-lg font-black text-primary"
            >
              {(form.displayName || "U").slice(0, 1).toUpperCase()}
            </div>
          {/if}
        </div>
        <div class="min-w-0 flex-1 pb-1">
          <p class="truncate text-lg leading-snug font-bold text-foreground">
            {form.displayName || "Your Display Name"}
          </p>
          <p class="truncate font-mono text-xs text-muted-foreground">
            @{form.handle || "handle"}
          </p>
        </div>
      </div>

      {#if bioPreviewHtml}
        <div
          class="max-h-96 overflow-y-auto border-t border-border/40 px-4 py-3 sm:px-5"
        >
          <MarkdownRenderer
            html={bioPreviewHtml}
            class="text-xs leading-relaxed text-muted-foreground"
          />
        </div>
      {/if}
    </div>
  </CardContent>
</Card>
