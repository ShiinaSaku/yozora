<script lang="ts">
  import { onMount } from "svelte"
  import { cn } from "@/lib/utils"

  export interface ArticleHeading {
    depth: number
    slug: string
    text: string
  }

  let {
    headings,
  }: {
    headings: ArticleHeading[]
  } = $props()

  const tocHeadings = $derived(
    headings.filter((h) => h.depth >= 2 && h.depth <= 3)
  )

  let observedSlug = $state("")
  let progress = $state(0)
  const activeSlug = $derived(observedSlug || tocHeadings[0]?.slug || "")

  onMount(() => {
    let rafId = 0

    const updateProgress = () => {
      rafId = 0
      const article = document.getElementById("update-article-body")
      if (!article) return
      const rect = article.getBoundingClientRect()
      const total = Math.max(1, article.offsetHeight - window.innerHeight * 0.5)
      const scrolled = Math.max(0, window.innerHeight * 0.25 - rect.top)
      progress = Math.min(1, Math.max(0, scrolled / total))
    }

    const scheduleProgress = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateProgress)
      }
    }

    updateProgress()
    window.addEventListener("scroll", scheduleProgress, { passive: true })
    window.addEventListener("resize", scheduleProgress, { passive: true })

    const targets = tocHeadings
      .map((item) => document.getElementById(item.slug))
      .filter((el): el is HTMLElement => el !== null)

    const observer =
      targets.length > 0 && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort(
                  (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
                )
              if (visible[0]?.target.id) {
                observedSlug = visible[0].target.id
              }
            },
            {
              rootMargin: "-88px 0px -65% 0px",
              threshold: [0, 1],
            }
          )
        : null

    for (const el of targets) observer?.observe(el)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", scheduleProgress)
      window.removeEventListener("resize", scheduleProgress)
      observer?.disconnect()
    }
  })
</script>

<div
  aria-hidden="true"
  class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-transparent"
>
  <div
    class="h-full origin-left bg-foreground/75 transition-transform duration-75 ease-out will-change-transform motion-reduce:hidden"
    style={`transform: scaleX(${progress})`}
  ></div>
</div>

{#if tocHeadings.length > 0}
  <div class="hidden flex-col gap-2.5 border-t border-border/60 pt-5 lg:flex">
    <p class="text-xs font-medium text-foreground">On this page</p>
    <nav aria-label="On this page" class="flex flex-col gap-1.5">
      {#each tocHeadings as heading (heading.slug)}
        {@const isActive = activeSlug === heading.slug}
        <a
          href={`#${heading.slug}`}
          onclick={() => (observedSlug = heading.slug)}
          class={cn(
            "text-[13px] leading-snug transition-colors duration-150",
            heading.depth === 3 && "pl-3",
            isActive
              ? "font-medium text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {heading.text}
        </a>
      {/each}
    </nav>
  </div>
{/if}
