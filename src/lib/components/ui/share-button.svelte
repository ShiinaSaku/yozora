<script lang="ts">
  import ShareMenu from "@/components/share-menu.svelte"
  import type { ButtonSize, ButtonVariant } from "@/lib/components/ui/button"

  let {
    title,
    url,
    text,
    className,
    variant,
    size,
    showLabel,
    label,
    align,
  }: {
    title: string
    url: string
    text?: string
    className?: string
    variant?: ButtonVariant
    size?: ButtonSize
    showLabel?: boolean
    label?: string
    align?: "start" | "end" | "center"
  } = $props()
</script>

<ShareMenu
  {title}
  {url}
  {text}
  {className}
  {variant}
  {size}
  {showLabel}
  {label}
  {align}
/>
