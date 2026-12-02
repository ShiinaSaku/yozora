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
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import type { ProfileState } from "./types"

  let { form }: { form: ProfileState } = $props()

  const trackers = $derived<
    Array<{
      id: "anilistUsername" | "malUsername"
      label: string
      name: "anilist" | "myAnimeList"
      username: string
      href: string
      placeholder: string
    }>
  >([
    {
      id: "anilistUsername",
      label: "AniList Username",
      name: "anilist",
      username: form.anilistUsername,
      href: `https://anilist.co/user/${form.anilistUsername}`,
      placeholder: "e.g. saksham",
    },
    {
      id: "malUsername",
      label: "MyAnimeList Username",
      name: "myAnimeList",
      username: form.malUsername,
      href: `https://myanimelist.net/profile/${form.malUsername}`,
      placeholder: "e.g. saksham",
    },
  ])
</script>

<Card>
  <CardHeader>
    <CardTitle>Connected Tracker Accounts</CardTitle>
    <CardDescription>
      Link your AniList and MyAnimeList profiles to display badges on your
      public profile.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {#each trackers as tracker (tracker.id)}
        <Field>
          <FieldLabel for={tracker.id}>
            <span class="flex items-center gap-1.5">
              <BrandIcon name={tracker.name} class="size-3.5" />
              {tracker.label}
            </span>
          </FieldLabel>
          <Input
            id={tracker.id}
            value={tracker.username}
            oninput={(event) => {
              form[tracker.id] = event.currentTarget.value
            }}
            placeholder={tracker.placeholder}
          />
          {#if tracker.username}
            <a
              href={tracker.href}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View {tracker.username}
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                size={12}
                strokeWidth={2}
                aria-hidden="true"
              />
            </a>
          {/if}
        </Field>
      {/each}
    </div>
  </CardContent>
</Card>
