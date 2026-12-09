<script lang="ts">
  import { authStore, isLoadedStore } from "@/lib/auth-client"

  const signedIn = $derived(Boolean($authStore.userId))
  const guest = $derived($isLoadedStore && !signedIn)
</script>

<section
  aria-labelledby="community-shelf-heading"
  class="grid items-center gap-5 rounded-3xl border border-border/60 bg-card p-6 sm:p-8 md:grid-cols-[1fr_auto]"
>
  <div class="max-w-2xl">
    <p
      class="mb-2 text-xs font-semibold tracking-widest text-muted-foreground uppercase"
    >
      Community / Watchlists
    </p>
    <h2 id="community-shelf-heading" class="text-2xl font-bold tracking-tight">
      Your anime shelf
    </h2>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      Save a series for later, mark the last episode you watched, and rate it
      when you finish. Keep your shelf private or share your picks on a public
      profile.
    </p>
  </div>
  <div class="flex flex-wrap items-center gap-4 md:flex-col md:items-end">
    <a
      href={guest ? "/sign-in?redirect=%2Flibrary" : "/library"}
      class="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
    >
      {guest ? "Sign in to start your shelf" : "Open your library"}
    </a>
    <a
      href="/community"
      class="text-sm font-semibold text-primary underline-offset-4 hover:underline"
    >
      Community: share and compare shelves
    </a>
  </div>
</section>
