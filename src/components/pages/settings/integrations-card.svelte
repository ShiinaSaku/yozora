<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    ArrowUpRight01Icon,
    Download04Icon,
    Loading03Icon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import { Button } from "@/lib/components/ui/button"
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
  let syncingAniList = $state(false)

  async function syncFromAniList() {
    const raw = form.anilistUsername.trim()
    if (!raw || syncingAniList) return
    syncingAniList = true
    try {
      const { data, error } = await actions.importLibrary.fromAniList({
        username: raw,
        rememberUsername: true,
      })
      if (error) throw new Error(error.message)
      form.anilistUsername = data.username
      toast.success(`Imported @${data.username} from AniList`, {
        description: `${data.added} added, ${data.updated} updated.`,
      })
    } catch (err) {
      toast.error("AniList import failed", {
        description:
          err instanceof Error && err.message
            ? err.message
            : "Could not reach AniList. Try again shortly.",
      })
    } finally {
      syncingAniList = false
    }
  }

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
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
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
              {#if tracker.id === "anilistUsername"}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={syncingAniList}
                  onclick={() => void syncFromAniList()}
                  class="h-7 rounded-lg px-2.5 text-xs"
                >
                  <HugeiconsIcon
                    icon={syncingAniList ? Loading03Icon : Download04Icon}
                    size={12}
                    strokeWidth={2}
                    class={syncingAniList ? "animate-spin" : ""}
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  Import / Sync list
                </Button>
              {/if}
            </div>
          {/if}
        </Field>
      {/each}
    </div>
  </CardContent>
</Card>
