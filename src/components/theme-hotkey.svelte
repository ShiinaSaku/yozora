<script lang="ts">
  import { onMount } from "svelte"
  import { toggleTheme } from "@/lib/theme"

  onMount(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return
      }

      if (
        (event.key.toLowerCase() === "d" &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey) ||
        (event.key.toLowerCase() === "d" &&
          (event.metaKey || event.ctrlKey) &&
          event.shiftKey)
      ) {
        event.preventDefault()
        toggleTheme()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  })
</script>
