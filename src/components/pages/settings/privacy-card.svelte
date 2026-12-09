<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import { cn } from "@/lib/utils"
  import type { ProfileState } from "./types"

  let { form }: { form: ProfileState } = $props()
</script>

<Card>
  <CardHeader>
    <CardTitle>Privacy &amp; Visibility</CardTitle>
    <CardDescription>
      Control who can view your profile and anime library shelf.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <div
      class={cn(
        "flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors",
        form.isPublic
          ? "border-primary/30 bg-primary/5"
          : "border-border/50 bg-muted/30"
      )}
    >
      <label class="flex cursor-pointer items-start gap-3">
        <input
          id="profile-is-public"
          name="isPublic"
          type="checkbox"
          checked={form.isPublic}
          onchange={(event) => {
            form.isPublic = event.currentTarget.checked
          }}
          class="mt-0.5 size-4 cursor-pointer rounded accent-primary"
        />
        <span>
          <span class="block text-sm font-semibold text-foreground">
            Public profile
          </span>
          <span class="mt-0.5 block text-xs text-muted-foreground">
            Anyone can view your anime library, stats and pinned showcase.
          </span>
        </span>
      </label>

      {#if form.isPublic && form.handle}
        <a
          href={`/u/${encodeURIComponent(form.handle)}`}
          class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          View profile
          <HugeiconsIcon
            icon={ArrowUpRight01Icon}
            size={14}
            strokeWidth={2}
            aria-hidden="true"
          />
        </a>
      {/if}
    </div>
  </CardContent>
</Card>
