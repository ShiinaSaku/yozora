<script lang="ts">
  import type { Attachment } from "svelte/attachments"
  import { cn } from "@/lib/utils"

  let {
    html,
    class: className,
  }: {
    /** Pre-rendered HTML from `renderMarkdown()` (server or client). */
    html: string
    class?: string
  } = $props()

  async function copyCode(button: HTMLButtonElement) {
    const code = button.closest(".markdown-code")?.querySelector("pre")
    if (!code) return

    try {
      await navigator.clipboard.writeText(code.textContent ?? "")
      button.textContent = "Copied!"
      button.dataset.copied = "true"
      setTimeout(() => {
        button.textContent = "Copy"
        delete button.dataset.copied
      }, 2000)
    } catch {
      // Clipboard access can be denied; leave the label untouched.
    }
  }

  /**
   * The copy buttons live inside the rendered HTML string, so delegate clicks
   * from the wrapper instead of hydrating one component per code block.
   */
  const enhanceCopyButtons: Attachment<HTMLElement> = (node) => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      const button = event.target.closest<HTMLButtonElement>("[data-copy]")
      if (button && node.contains(button)) void copyCode(button)
    }

    node.addEventListener("click", onClick)
    return () => {
      node.removeEventListener("click", onClick)
    }
  }
</script>

{#if html}
  <div class={cn("markdown-body", className)} {@attach enhanceCopyButtons}>
    <!-- Sanitized by `renderMarkdown()`: Comark escapes text and the security
         plugin strips unsafe tags before this HTML is produced. -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html html}
  </div>
{/if}
