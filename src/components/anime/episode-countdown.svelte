<script lang="ts">
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { RadioIcon } from "@hugeicons/core-free-icons"
  import { countdownParts, watchAiringClock } from "@/lib/utils/airing-clock"
  import { createUserTimezone } from "@/lib/utils/user-timezone.svelte"
  import type { Anime } from "@/lib/types/anime"

  let {
    airing,
    initialNow,
  }: { airing: NonNullable<Anime["nextAiring"]>; initialNow: number } = $props()
  const timezone = createUserTimezone()
  let now = $state<number | null>(null)
  onMount(() => watchAiringClock((stamp) => (now = stamp)))
  const remaining = $derived(airing.airingAt - (now ?? initialNow))
  const date = $derived(new Date(airing.airingAt * 1000))
  const schedule = $derived(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone.isClient ? timezone.timeZone : "Asia/Tokyo",
      month: "short",
      day: "numeric",
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date)
  )
</script>

<section
  id="airing-countdown"
  aria-labelledby="countdown-title"
  class="grid items-center gap-5 rounded-3xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto] sm:gap-8 sm:p-6 lg:p-8"
>
  <div class="flex min-w-0 flex-col items-start gap-1.5">
    <p
      class="flex items-center gap-1.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase"
    >
      <HugeiconsIcon icon={RadioIcon} size={15} aria-hidden="true" /> Japanese broadcast
    </p>
    <h2
      id="countdown-title"
      class="text-2xl leading-tight font-semibold tracking-tight text-foreground lg:text-3xl"
    >
      Episode {airing.episode}
    </h2>
    <time datetime={date.toISOString()} class="text-sm text-muted-foreground">
      {schedule}
    </time>
  </div>
  {#if remaining > 0}
    <div
      role="timer"
      aria-label="Time until broadcast"
      aria-live="off"
      class="grid grid-cols-4 rounded-2xl bg-[linear-gradient(135deg,#352c4b,#221d30_75%)] px-1 py-4 text-[#f9f1df] ring-1 ring-white/10 ring-inset sm:min-w-80 sm:px-3 lg:min-w-112 lg:py-5"
    >
      {#each countdownParts(remaining) as part (part.unit)}
        <div
          class="flex min-w-0 flex-col items-center gap-1.5 border-s border-white/15 first:border-0"
        >
          <span
            class="font-sans text-3xl leading-none font-medium tracking-tight tabular-nums sm:text-4xl lg:text-5xl"
          >
            {String(part.value).padStart(2, "0")}
          </span>
          <span class="text-[0.6875rem] font-medium text-[#d7cbe3] sm:text-xs">
            {part.unit}
          </span>
        </div>
      {/each}
    </div>
  {/if}
  <p
    role="status"
    class={remaining > 0
      ? "sr-only"
      : "rounded-2xl bg-muted/60 px-5 py-4 text-base font-semibold"}
  >
    {remaining <= 0 ? "Scheduled airtime reached" : ""}
  </p>
</section>
