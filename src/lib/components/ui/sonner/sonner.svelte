<script lang="ts">
  import { onMount } from "svelte"
  import { watchTheme, type ResolvedTheme } from "@/lib/theme"
  import {
    Toaster as Sonner,
    type ToasterProps as SonnerProps,
  } from "svelte-sonner"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons"
  import { MultiplicationSignCircleIcon } from "@hugeicons/core-free-icons"
  import { InformationCircleIcon } from "@hugeicons/core-free-icons"
  import { Alert02Icon } from "@hugeicons/core-free-icons"

  let { ...restProps }: SonnerProps = $props()

  // Sonner paints its own chrome, so it needs the resolved theme (not "system").
  let theme = $state<ResolvedTheme>("dark")

  /**
   * svelte-sonner puts `tabindex="-1"` on its live region <section> and its
   * toaster <ol> so the Alt+T hotkey can focus them. Astro's dev-toolbar audit
   * flags `tabindex` on non-interactive elements (only <div>/<span> are
   * excused), and it inspects the DOM — so a `svelte-ignore` cannot silence it.
   *
   * The attribute is removed here instead, which is safe:
   *   - the <section> is never focused by anything in the library;
   *   - the <ol> was only focused for the hotkey, and the toast <li> items keep
   *     their own tabindex="0", so the hotkey is re-pointed at those below.
   *
   * A MutationObserver rather than a one-shot call: the toaster re-renders when
   * toasts come and go, and an earlier one-shot cleanup lost the race with the
   * audit on first paint.
   */
  const TOASTER_TARGETS =
    'section[aria-label^="Notifications"][tabindex], ol[data-sonner-toaster][tabindex]'

  function stripToasterTabindex(root: ParentNode): void {
    if (root instanceof Element && root.matches(TOASTER_TARGETS)) {
      root.removeAttribute("tabindex")
    }
    for (const element of root.querySelectorAll(TOASTER_TARGETS)) {
      element.removeAttribute("tabindex")
    }
  }

  onMount(() => {
    stripToasterTabindex(document.body)

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) stripToasterTabindex(node)
        }
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })

    // Alt+T is Sonner's "expand and focus the toaster" shortcut. It calls
    // focus() on the <ol>, which is no longer focusable, so move focus to the
    // first toast ourselves — same destination the keyboard user wanted.
    const onHotkey = (event: KeyboardEvent) => {
      if (!event.altKey || event.code !== "KeyT") return
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>("[data-sonner-toast]")
          ?.focus({ preventScroll: true })
      })
    }
    window.addEventListener("keydown", onHotkey)

    const unsubscribeTheme = watchTheme((next) => {
      theme = next.resolved
    })

    return () => {
      observer.disconnect()
      window.removeEventListener("keydown", onHotkey)
      unsubscribeTheme()
    }
  })
</script>

<Sonner
  {theme}
  class="toaster group"
  style="--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border);"
  toastOptions={{
    classes: {
      toast: "cn-toast",
    },
  }}
  {...restProps}
>
  {#snippet loadingIcon()}
    <HugeiconsIcon
      icon={Loading03Icon}
      strokeWidth={2}
      class="size-4 animate-spin"
    />
  {/snippet}
  {#snippet successIcon()}
    <HugeiconsIcon
      icon={CheckmarkCircle02Icon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet errorIcon()}
    <HugeiconsIcon
      icon={MultiplicationSignCircleIcon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet infoIcon()}
    <HugeiconsIcon
      icon={InformationCircleIcon}
      strokeWidth={2}
      class="size-4"
    />
  {/snippet}
  {#snippet warningIcon()}
    <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} class="size-4" />
  {/snippet}
</Sonner>
