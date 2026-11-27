<script lang="ts">
  import { toast } from "svelte-sonner"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    EllipsisIcon,
    LinkIcon,
    Linkedin01Icon,
    Share02Icon,
  } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
  } from "@/lib/components/ui/dropdown-menu"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import type { ButtonSize, ButtonVariant } from "@/lib/components/ui/button"

  let {
    title,
    url,
    text,
    className,
    variant = "outline",
    size = "default",
    showLabel = false,
    label = "Share",
    align = "end",
  }: {
    /** Title passed to the native share sheet. */
    title: string
    /** URL to share. Relative URLs are resolved against the current origin. */
    url: string
    /** Optional descriptive text passed to the native share sheet / tweet. */
    text?: string
    className?: string
    variant?: ButtonVariant
    size?: ButtonSize
    showLabel?: boolean
    label?: string
    align?: "start" | "end" | "center"
  } = $props()

  const absoluteUrl = $derived(
    url.startsWith("http")
      ? url
      : typeof window !== "undefined"
        ? new URL(url, window.location.origin).toString()
        : url
  )

  const shareText = $derived(text || `Check out ${title} on Yozora`)
  const urlEncoded = $derived(encodeURIComponent(absoluteUrl))
  const isWebShareAvailable = $derived(
    typeof navigator !== "undefined" && "share" in navigator
  )

  const buttonSize = $derived(
    showLabel
      ? size === "icon-sm"
        ? "sm"
        : size === "icon-lg"
          ? "lg"
          : size === "icon"
            ? "default"
            : size
      : size === "default"
        ? "icon"
        : size === "sm"
          ? "icon-sm"
          : size === "lg"
            ? "icon-lg"
            : size
  )

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      return false
    }
  }

  async function copyLink() {
    const copied = await copyText(absoluteUrl)
    if (copied) {
      toast.success("Link copied", {
        description: "Share URL copied to clipboard.",
      })
    } else {
      toast.error("Could not copy link")
    }
  }

  function nativeShare() {
    void navigator
      .share({ title, text: shareText, url: absoluteUrl })
      .catch(() => {})
  }
</script>

<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet child({ props })}
      <Button
        {...props}
        {variant}
        size={buttonSize}
        aria-label={label}
        class={className}
      >
        <HugeiconsIcon
          icon={Share02Icon}
          strokeWidth={2}
          class="size-4 shrink-0 opacity-85"
        />
        {#if showLabel}<span>{label}</span>{/if}
      </Button>
    {/snippet}
  </DropdownMenuTrigger>

  <DropdownMenuContent {align} alignOffset={0} sideOffset={6}>
    <DropdownMenuItem onclick={copyLink}>
      <HugeiconsIcon icon={LinkIcon} strokeWidth={2} class="size-4" />
      <span>Copy link</span>
    </DropdownMenuItem>

    <DropdownMenuItem>
      {#snippet child({ props })}
        <a
          {...props}
          href={`https://x.com/intent/tweet?url=${urlEncoded}&text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <BrandIcon name="x" class="size-4" />
          <span>Share on X</span>
        </a>
      {/snippet}
    </DropdownMenuItem>

    <DropdownMenuItem>
      {#snippet child({ props })}
        <a
          {...props}
          href={`https://www.linkedin.com/sharing/share-offsite?url=${urlEncoded}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <HugeiconsIcon icon={Linkedin01Icon} strokeWidth={2} class="size-4" />
          <span>Share on LinkedIn</span>
        </a>
      {/snippet}
    </DropdownMenuItem>

    {#if isWebShareAvailable}
      <DropdownMenuItem closeOnSelect={false} onclick={nativeShare}>
        <HugeiconsIcon icon={EllipsisIcon} strokeWidth={2} class="size-4" />
        <span>Other app</span>
      </DropdownMenuItem>
    {/if}
  </DropdownMenuContent>
</DropdownMenu>
