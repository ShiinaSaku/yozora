<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { tick } from "svelte"
  import {
    CodeIcon,
    Columns2,
    HeadingIcon,
    Idea01Icon,
    Image01Icon,
    LeftToRightListBulletIcon,
    LeftToRightListNumberIcon,
    Link01Icon,
    PencilEdit02Icon,
    QuoteDownIcon,
    SourceCodeIcon,
    Table01Icon,
    Task01Icon,
    TextBoldIcon,
    TextItalicIcon,
    TextStrikethroughIcon,
    ViewIcon,
  } from "@hugeicons/core-free-icons"
  import { Button } from "@/lib/components/ui/button"
  import { Textarea } from "@/lib/components/ui/textarea"
  import MarkdownRenderer from "@/components/ui/markdown-renderer.svelte"
  import { renderMarkdown } from "@/lib/markdown"
  import { cn } from "@/lib/utils"
  import MarkdownArtworkPicker from "./markdown-artwork-picker.svelte"
  import { insertArtworkMarkdown } from "./markdown-artwork"

  let {
    value = $bindable(""),
    placeholder = "Write in GitHub Flavored Markdown...",
    minHeight = "220px",
    maxLength,
    catalogArtwork = false,
    class: className,
  }: {
    value?: string
    placeholder?: string
    minHeight?: string
    maxLength?: number
    catalogArtwork?: boolean
    class?: string
  } = $props()
  const id = $props.id()

  type TabType = "write" | "preview" | "split"

  const tabs: Array<{ value: TabType; label: string; icon: typeof ViewIcon }> =
    [
      { value: "write", label: "Write", icon: PencilEdit02Icon },
      { value: "preview", label: "Preview", icon: ViewIcon },
      { value: "split", label: "Split", icon: Columns2 },
    ]

  const tools = [
    {
      title: "Heading (###)",
      icon: HeadingIcon,
      prefix: "### ",
      suffix: "",
      text: "Heading",
    },
    {
      title: "Bold (⌘B)",
      icon: TextBoldIcon,
      prefix: "**",
      suffix: "**",
      text: "bold text",
    },
    {
      title: "Italic (⌘I)",
      icon: TextItalicIcon,
      prefix: "*",
      suffix: "*",
      text: "italic text",
    },
    {
      title: "Strikethrough",
      icon: TextStrikethroughIcon,
      prefix: "~~",
      suffix: "~~",
      text: "strikethrough",
    },
    {
      title: "Quote (>)",
      icon: QuoteDownIcon,
      prefix: "> ",
      suffix: "",
      text: "Quote",
    },
    {
      title: "Inline Code",
      icon: CodeIcon,
      prefix: "`",
      suffix: "`",
      text: "code",
    },
    {
      title: "Code Block",
      icon: SourceCodeIcon,
      prefix: "```ts\n",
      suffix: "\n```",
      text: "// code here",
    },
    {
      title: "Bullet List (-)",
      icon: LeftToRightListBulletIcon,
      prefix: "- ",
      suffix: "",
      text: "List item",
    },
    {
      title: "Numbered List (1.)",
      icon: LeftToRightListNumberIcon,
      prefix: "1. ",
      suffix: "",
      text: "Numbered item",
    },
    {
      title: "Task List (- [ ])",
      icon: Task01Icon,
      prefix: "- [ ] ",
      suffix: "",
      text: "Task item",
    },
    {
      title: "Insert Link (⌘K)",
      icon: Link01Icon,
      prefix: "[",
      suffix: "](https://)",
      text: "Link Title",
    },
    {
      title: "Insert Image",
      icon: Image01Icon,
      prefix: "![",
      suffix: "](https://)",
      text: "Image Alt",
    },
    {
      title: "Insert Table",
      icon: Table01Icon,
      prefix: "| Header 1 | Header 2 |\n|---|---|\n| Cell 1 | Cell 2 |\n",
      suffix: "",
      text: "",
    },
    {
      title: "Insert GitHub Callout Alert",
      icon: Idea01Icon,
      prefix: "> [!TIP]\n> ",
      suffix: "",
      text: "Write your tip or note here",
    },
  ]

  let activeTab = $state<TabType>("write")
  let textarea = $state<HTMLTextAreaElement | null>(null)
  let previewHtml = $state("")

  const wordCount = $derived(
    value.trim() ? value.trim().split(/\s+/).length : 0
  )
  const charCount = $derived(value.length)

  // The preview is rendered by the same Comark pipeline as published profiles,
  // debounced so typing stays responsive.
  $effect(() => {
    const source = value
    if (!source.trim()) {
      previewHtml = ""
      return
    }

    let active = true
    const delay = activeTab === "write" ? 180 : 0
    const timer = setTimeout(() => {
      void renderMarkdown(source).then((html) => {
        if (active) previewHtml = html
      })
    }, delay)

    return () => {
      active = false
      clearTimeout(timer)
    }
  })

  function insertFormatting(prefix: string, suffix = "", defaultText = "") {
    const field = textarea
    if (!field) return

    const start = field.selectionStart
    const end = field.selectionEnd
    const selected = value.substring(start, end)
    const replacement = selected
      ? `${prefix}${selected}${suffix}`
      : `${prefix}${defaultText}${suffix}`

    value = value.substring(0, start) + replacement + value.substring(end)

    setTimeout(() => {
      field.focus()
      const cursorPos = selected
        ? start + prefix.length + selected.length + suffix.length
        : start + prefix.length
      field.setSelectionRange(
        cursorPos,
        cursorPos + (selected ? 0 : defaultText.length)
      )
    }, 0)
  }

  function insertArtwork(markdown: string) {
    const field = activeTab === "preview" ? null : textarea
    const source = field?.value ?? value
    const insertion = insertArtworkMarkdown(
      source,
      markdown,
      field?.selectionStart ?? source.length,
      field?.selectionEnd ?? source.length,
      maxLength
    )
    if (!insertion) return false

    value = insertion.value
    if (field) {
      void tick().then(() =>
        field.setSelectionRange(insertion.cursor, insertion.cursor)
      )
    }
    return true
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey)) return

    if (event.key === "b") {
      event.preventDefault()
      insertFormatting("**", "**", "bold text")
    } else if (event.key === "i") {
      event.preventDefault()
      insertFormatting("*", "*", "italic text")
    } else if (event.key === "k") {
      event.preventDefault()
      insertFormatting("[", "](https://)", "link title")
    }
  }
</script>

{#snippet editorTextarea()}
  <Textarea
    id={`${id}-source`}
    name={`${id}-source`}
    bind:ref={textarea}
    bind:value
    onkeydown={handleKeyDown}
    {placeholder}
    aria-label="Markdown source"
    maxlength={maxLength}
    style={`min-height: ${minHeight}`}
    class="min-h-0 flex-1 resize-none rounded-none border-0 bg-transparent px-4 py-3 shadow-none focus-visible:ring-0 dark:bg-transparent"
  />
{/snippet}

{#snippet previewPane(message: string)}
  <div
    class="max-h-125 overflow-y-auto bg-muted/10 p-4"
    style={`min-height: ${minHeight}`}
  >
    {#if value.trim()}
      <MarkdownRenderer html={previewHtml} />
    {:else}
      <div class="py-12 text-center text-xs text-muted-foreground italic">
        {message}
      </div>
    {/if}
  </div>
{/snippet}

<div
  class={cn(
    "flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs",
    className
  )}
>
  <div
    class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/50 bg-muted/40 px-3 py-2"
  >
    <div
      role="tablist"
      aria-label="Editor view mode"
      class="flex items-center gap-1 rounded-xl border border-border/40 bg-muted/80 p-0.5"
    >
      {#each tabs as tab (tab.value)}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === tab.value}
          onclick={() => (activeTab = tab.value)}
          class={cn(
            "flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors",
            tab.value === "split" ? "hidden md:flex" : "",
            activeTab === tab.value
              ? "bg-background text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <HugeiconsIcon
            icon={tab.icon}
            size={14}
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>{tab.label}</span>
        </button>
      {/each}
    </div>

    {#if catalogArtwork}
      <MarkdownArtworkPicker onInsert={insertArtwork} />
    {/if}

    {#if activeTab !== "preview"}
      <div
        class="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto text-muted-foreground"
      >
        {#each tools as tool, index (tool.title)}
          {#if index === 4 || index === 7 || index === 10}
            <span class="mx-1 h-4 w-px bg-border/60"></span>
          {/if}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={tool.title}
            onclick={() =>
              insertFormatting(tool.prefix, tool.suffix, tool.text)}
            title={tool.title}
          >
            <HugeiconsIcon
              icon={tool.icon}
              size={14}
              strokeWidth={2}
              aria-hidden="true"
            />
          </Button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="min-h-0 flex-1 bg-background">
    {#if activeTab === "write"}
      {@render editorTextarea()}
    {:else if activeTab === "preview"}
      {@render previewPane(
        "Nothing to preview yet. Switch back to “Write” to start typing."
      )}
    {:else}
      <div
        class="grid grid-cols-1 divide-y divide-border/50 md:grid-cols-2 md:divide-x md:divide-y-0"
      >
        {@render editorTextarea()}
        {@render previewPane("Live preview will render here...")}
      </div>
    {/if}
  </div>

  <div
    class="flex shrink-0 items-center justify-between border-t border-border/40 bg-muted/20 px-4 py-2 font-mono text-xs text-muted-foreground"
  >
    <div class="flex items-center gap-3 tabular-nums">
      <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
      <span>·</span>
      <span
        class={maxLength && charCount >= maxLength * 0.9
          ? "font-medium text-amber-500"
          : ""}
      >
        {charCount}{maxLength ? ` / ${maxLength}` : " chars"}
      </span>
    </div>

    <span class="flex items-center gap-1 text-xs text-muted-foreground/80">
      GitHub Flavored Markdown (GFM)
    </span>
  </div>
</div>
