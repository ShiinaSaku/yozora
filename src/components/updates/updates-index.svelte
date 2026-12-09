<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { RssIcon, Search01Icon } from "@hugeicons/core-free-icons"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import VerifiedBadge from "@/components/ui/verified-badge.svelte"
  import { Button } from "@/lib/components/ui/button"
  import { UPDATE_CATEGORIES, type UpdateSummary } from "@/lib/updates"
  import {
    CREATOR_PROFILE_PATH,
    isVerifiedCreatorHandle,
  } from "@/lib/verified-creators"
  import { cn } from "@/lib/utils"

  let {
    posts,
    donateUrl,
  }: {
    posts: UpdateSummary[]
    donateUrl?: string
  } = $props()

  let activeCategory = $state<(typeof UPDATE_CATEGORIES)[number]>("All")
  let searchQuery = $state("")

  const categoryCounts = $derived.by(() => {
    const counts: Record<string, number> = { All: posts.length }
    for (const post of posts) {
      counts[post.category] = (counts[post.category] ?? 0) + 1
    }
    return counts
  })

  const visibleCategories = $derived(
    UPDATE_CATEGORIES.filter(
      (cat) => cat === "All" || (categoryCounts[cat] ?? 0) > 0
    )
  )

  const trimmedQuery = $derived(searchQuery.trim().toLowerCase())
  const isDefaultView = $derived(
    activeCategory === "All" && trimmedQuery.length === 0
  )

  const filteredPosts = $derived.by(() => {
    let list =
      activeCategory === "All"
        ? posts
        : posts.filter((post) => post.category === activeCategory)

    if (trimmedQuery) {
      list = list.filter(
        (post) =>
          post.title.toLowerCase().includes(trimmedQuery) ||
          post.description.toLowerCase().includes(trimmedQuery) ||
          post.category.toLowerCase().includes(trimmedQuery) ||
          post.author.name.toLowerCase().includes(trimmedQuery) ||
          post.highlights.some((h) => h.toLowerCase().includes(trimmedQuery))
      )
    }

    return list
  })

  const showcasePosts = $derived.by(() => {
    if (!isDefaultView) return []
    const featured = posts.filter((post) => post.featured)
    const rest = posts.filter((post) => !post.featured)
    return [...featured, ...rest].slice(0, 3)
  })

  const archivePosts = $derived.by(() => {
    if (!isDefaultView) return filteredPosts
    const showcaseSlugs = new Set(showcasePosts.map((post) => post.slug))
    return posts.filter((post) => !showcaseSlugs.has(post.slug))
  })
</script>

<div class="flex flex-col">
  <div
    class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
  >
    <div
      role="tablist"
      aria-label="Filter updates by category"
      class="no-scrollbar flex items-center gap-1 overflow-x-auto"
    >
      {#each visibleCategories as category (category)}
        {@const selected = activeCategory === category}
        <button
          type="button"
          role="tab"
          aria-selected={selected}
          onclick={() => (activeCategory = category)}
          class={cn(
            "interactive-press shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            selected
              ? "bg-foreground/10 font-medium text-foreground"
              : "font-normal text-muted-foreground hover:text-foreground"
          )}
        >
          {category}
        </button>
      {/each}
    </div>

    <div class="flex items-center gap-2 sm:shrink-0">
      <div class="relative flex-1 sm:w-56 sm:flex-initial">
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          strokeWidth={2}
          class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground/80"
          aria-hidden="true"
        />
        <input
          id="updates-search"
          name="q"
          type="search"
          bind:value={searchQuery}
          placeholder="Search updates..."
          aria-label="Search updates"
          class="h-9 w-full rounded-full border border-border/60 bg-background/80 pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
        {#if searchQuery}
          <button
            type="button"
            onclick={() => (searchQuery = "")}
            aria-label="Clear search"
            class="absolute top-1/2 right-2.5 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
            </svg>
          </button>
        {/if}
      </div>

      <a
        href="/rss.xml"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Subscribe via RSS"
        title="RSS Feed"
        class="interactive-press flex size-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:border-border hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <HugeiconsIcon
          icon={RssIcon}
          size={15}
          strokeWidth={2}
          aria-hidden="true"
        />
      </a>
    </div>
  </div>

  {#if showcasePosts.length > 0}
    <section aria-label="Featured articles" class="mt-8">
      <div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {#each showcasePosts as post (post.slug)}
          {@const isVerifiedAuthor = isVerifiedCreatorHandle(
            post.author.handle
          )}
          <article
            class="group relative flex flex-col justify-between rounded-sm border border-border/50 bg-card/85 p-6 pb-7 transition-colors duration-200 hover:bg-muted/55 lg:min-h-[380px] dark:bg-card/70 dark:hover:bg-card"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2.5 text-[13px]">
                <time datetime={post.pubDate} class="text-foreground">
                  {post.pubDateLabel}
                </time>
                <span class="text-muted-foreground">{post.category}</span>
              </div>

              <h2
                class="mt-4 text-2xl leading-[1.18] font-medium tracking-[-0.025em] text-balance text-foreground transition-colors group-hover:text-foreground/90 sm:text-[26px]"
              >
                <a
                  href={`/updates/${post.slug}`}
                  class="after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {post.title}
                </a>
              </h2>
            </div>

            <div class="mt-auto flex flex-col gap-5 pt-10">
              <p
                class="line-clamp-3 text-sm leading-relaxed text-pretty text-muted-foreground"
              >
                {post.description}
              </p>

              <div class="flex items-center gap-2.5 text-[13px]">
                {#if post.author.avatar}
                  <img
                    src={post.author.avatar}
                    alt=""
                    width="24"
                    height="24"
                    loading="eager"
                    decoding="async"
                    class="size-6 shrink-0 rounded-full border border-border/70 bg-muted object-cover"
                  />
                {/if}
                <div
                  class="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug"
                >
                  {#if isVerifiedAuthor}
                    <a
                      href={CREATOR_PROFILE_PATH}
                      class="relative z-10 inline-flex min-h-11 items-center gap-1 rounded-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
                    >
                      <span>{post.author.name}</span>
                      <VerifiedBadge size="sm" />
                    </a>
                  {:else}
                    <span class="font-medium text-foreground">
                      {post.author.name}
                    </span>
                  {/if}
                  <span class="text-muted-foreground">
                    {post.author.role}
                  </span>
                </div>
              </div>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {/if}

  {#if archivePosts.length > 0}
    <section
      aria-label="Updates archive"
      class={cn(showcasePosts.length > 0 ? "mt-14 sm:mt-16" : "mt-8")}
    >
      <div
        class="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3"
      >
        {#each archivePosts as post (post.slug)}
          {@const isVerifiedAuthor = isVerifiedCreatorHandle(
            post.author.handle
          )}
          <article
            class="group relative flex flex-col justify-between gap-7 rounded-sm border border-transparent p-5 transition-colors duration-150 hover:border-border/50 hover:bg-muted/45 max-md:border-b max-md:border-border/50 max-md:px-0 max-md:pb-8"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2.5 text-[13px]">
                <time datetime={post.pubDate} class="text-foreground">
                  {post.pubDateLabel}
                </time>
                <span class="text-muted-foreground">{post.category}</span>
              </div>

              <h3
                class="mt-3.5 text-xl leading-[1.24] font-medium tracking-[-0.02em] text-balance text-foreground"
              >
                <a
                  href={`/updates/${post.slug}`}
                  class="after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {post.title}
                </a>
              </h3>

              <p
                class="mt-2.5 line-clamp-2 text-sm leading-relaxed text-pretty text-muted-foreground"
              >
                {post.description}
              </p>
            </div>

            <div class="flex items-center gap-2.5 text-[13px]">
              {#if post.author.avatar}
                <img
                  src={post.author.avatar}
                  alt=""
                  width="22"
                  height="22"
                  loading="lazy"
                  decoding="async"
                  class="size-5.5 shrink-0 rounded-full border border-border/70 bg-muted object-cover"
                />
              {/if}
              <div
                class="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug"
              >
                {#if isVerifiedAuthor}
                  <a
                    href={CREATOR_PROFILE_PATH}
                    class="relative z-10 inline-flex min-h-11 items-center gap-1 rounded-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
                  >
                    <span>{post.author.name}</span>
                    <VerifiedBadge size="sm" />
                  </a>
                {:else}
                  <span class="font-medium text-foreground">
                    {post.author.name}
                  </span>
                {/if}
                <span class="text-muted-foreground">{post.author.role}</span>
              </div>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {:else if showcasePosts.length === 0}
    <div
      class="mt-10 rounded-sm border border-border/50 bg-card/50 p-10 text-center"
    >
      <p class="text-sm text-muted-foreground">
        No matching updates found{#if trimmedQuery}
          for &ldquo;{searchQuery.trim()}&rdquo;{/if}{#if activeCategory !== "All"}
          in {activeCategory}{/if}.
      </p>
      <button
        type="button"
        onclick={() => {
          activeCategory = "All"
          searchQuery = ""
        }}
        class="mt-3 cursor-pointer text-xs font-medium text-foreground underline underline-offset-4 hover:text-primary"
      >
        Reset filters
      </button>
    </div>
  {/if}

  <div
    class="mt-16 flex flex-col gap-5 border-t border-border/60 pt-8 sm:mt-20 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex flex-col gap-1">
      <h2 class="text-sm font-medium text-foreground">
        Free forever, community supported
      </h2>
      <p class="max-w-xl text-sm text-muted-foreground">
        Zero paywalls, zero ads, MIT licensed. Voluntary support funds domain
        and edge infrastructure.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2.5 sm:shrink-0">
      {#if donateUrl}
        <Button
          href={donateUrl}
          target="_blank"
          rel="noopener noreferrer"
          size="sm"
          class="rounded-full px-4"
        >
          Donate
        </Button>
      {/if}
      <Button
        href="https://github.com/shiinasaku/yozora"
        target="_blank"
        rel="noopener noreferrer"
        variant={donateUrl ? "outline" : "default"}
        size="sm"
        class="rounded-full px-4"
      >
        <BrandIcon
          name="github"
          class="size-3.5 shrink-0"
          data-icon="inline-start"
        />
        <span>Star on GitHub</span>
      </Button>
      <Button
        href="/pricing"
        variant="outline"
        size="sm"
        class="rounded-full px-4"
      >
        Open Access
      </Button>
    </div>
  </div>
</div>
