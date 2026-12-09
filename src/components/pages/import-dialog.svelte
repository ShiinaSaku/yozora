<script lang="ts">
  /**
   * Import a watchlist from another tracker.
   *
   * This dialog is the conversion moment: a tracker is only worth switching to if
   * the years of history in the old one come with you. AniList is read by
   * username (public GraphQL, no OAuth); MyAnimeList is read from its
   * `animelist.xml` export because MAL exposes no unauthenticated list API.
   */
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Alert02Icon,
    CheckmarkCircle02Icon,
    Loading03Icon,
    Upload04Icon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { toast } from "svelte-sonner"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import { Button } from "@/lib/components/ui/button"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
  } from "@/lib/components/ui/dialog"
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
  } from "@/lib/components/ui/tabs"

  let {
    open = $bindable(false),
    suggestedAniListUsername = "",
    onImported,
  }: {
    open: boolean
    suggestedAniListUsername?: string
    onImported?: (aniListUsername?: string) => void
  } = $props()

  import { untrack } from "svelte"

  let source = $state("anilist")
  // Seeded once; the effect below picks up a profile that arrives after mount.
  let username = $state(untrack(() => suggestedAniListUsername))
  let rememberUsername = $state(true)
  let xml = $state("")
  let fileName = $state("")
  let isImporting = $state(false)
  let result = $state<{
    added: number
    updated: number
    unmatched: number
    total: number
  } | null>(null)

  // Keep the prefill in sync if the profile loads after this island mounts.
  $effect(() => {
    if (!username && suggestedAniListUsername)
      username = suggestedAniListUsername
  })

  async function pickFile(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    if (file.size > 8_000_000) {
      toast.error("File too large", {
        description: "That export is bigger than 8 MB.",
      })
      return
    }
    fileName = file.name
    xml = await file.text()
  }

  async function runAniListImport() {
    const name = username.trim()
    if (!name || isImporting) return
    isImporting = true
    result = null
    try {
      const { data, error } = await actions.importLibrary.fromAniList({
        username: name,
        rememberUsername,
      })
      if (error) throw new Error(error.message)
      username = data.username
      result = data
      toast.success("AniList list imported", {
        description: `${data.added} added, ${data.updated} updated.`,
      })
      onImported?.(data.username)
    } catch (error) {
      toast.error("Import failed", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Could not reach AniList. Try again in a moment.",
      })
    } finally {
      isImporting = false
    }
  }

  async function runMalImport() {
    if (!xml.trim() || isImporting) return
    isImporting = true
    result = null
    try {
      const { data, error } = await actions.importLibrary.fromMal({ xml })
      if (error) throw new Error(error.message)
      result = data
      toast.success("MyAnimeList import finished", {
        description: `${data.added} added, ${data.updated} updated.`,
      })
      onImported?.()
    } catch (error) {
      toast.error("Import failed", {
        description:
          error instanceof Error && error.message
            ? error.message
            : "Could not read that file.",
      })
    } finally {
      isImporting = false
    }
  }
</script>

<Dialog bind:open>
  <DialogContent class="sm:max-w-lg">
    <DialogHeader>
      <DialogTitle>Bring your list with you</DialogTitle>
      <DialogDescription>
        Import from another tracker. Progress, scores, statuses and notes come
        across; anything already here keeps the higher episode count.
      </DialogDescription>
    </DialogHeader>

    <Tabs bind:value={source} class="w-full">
      <TabsList class="w-full">
        <TabsTrigger value="anilist" class="gap-1.5">
          <BrandIcon name="anilist" class="size-3.5 shrink-0 text-anilist" />
          <span>AniList</span>
        </TabsTrigger>
        <TabsTrigger value="mal" class="gap-1.5">
          <BrandIcon name="myAnimeList" class="size-4 shrink-0 text-mal" />
          <span>MyAnimeList</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="anilist">
        <div class="flex flex-col gap-4 pt-4">
          <Field>
            <FieldLabel for="import-anilist">
              AniList username or URL
            </FieldLabel>
            <div class="flex gap-2">
              <Input
                id="import-anilist"
                bind:value={username}
                placeholder="username or anilist.co/user/name"
                autocomplete="off"
                maxlength={160}
                onkeydown={(event) => {
                  if (event.key === "Enter") void runAniListImport()
                }}
              />
              <Button
                onclick={() => void runAniListImport()}
                disabled={!username.trim() || isImporting}
              >
                {#if isImporting}
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={14}
                    strokeWidth={2}
                    class="animate-spin"
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                {:else}
                  <BrandIcon
                    name="anilist"
                    class="size-3.5 shrink-0"
                    data-icon="inline-start"
                  />
                {/if}
                Import
              </Button>
            </div>
            <label
              class="flex cursor-pointer items-center gap-2 pt-1 text-xs text-muted-foreground"
            >
              <input
                id="import-remember-username"
                name="rememberUsername"
                type="checkbox"
                bind:checked={rememberUsername}
                class="size-3.5 rounded border-border accent-primary"
              />
              <span>Remember handle on profile for one-click library sync</span>
            </label>
            <p class="text-xs text-muted-foreground">
              Your AniList profile must be public. Nothing is posted back to
              AniList.
            </p>
          </Field>
        </div>
      </TabsContent>

      <TabsContent value="mal">
        <div class="flex flex-col gap-4 pt-4">
          <div class="rounded-xl border border-border/60 bg-muted/30 p-3">
            <p class="text-xs leading-relaxed text-muted-foreground">
              On MyAnimeList open <strong>
                Profile → Anime List → Export
              </strong>, then upload the
              <code class="font-mono">animelist.xml</code> file here. It is read in
              your browser and never stored.
            </p>
          </div>

          <label
            class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border/70 px-4 py-6 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <HugeiconsIcon
              icon={Upload04Icon}
              size={22}
              strokeWidth={2}
              class="text-muted-foreground"
              aria-hidden="true"
            />
            <span class="text-sm font-semibold text-foreground">
              {fileName || "Choose animelist.xml"}
            </span>
            <span class="text-xs text-muted-foreground">
              {#if xml}
                {(xml.length / 1024).toFixed(0)} KB ready to import
              {:else}
                Exported from your MAL profile settings
              {/if}
            </span>
            <input
              id="import-mal-file"
              name="malXml"
              type="file"
              accept=".xml,text/xml,application/xml"
              class="sr-only"
              onchange={pickFile}
            />
          </label>

          <Button
            onclick={() => void runMalImport()}
            disabled={!xml || isImporting}
          >
            {#if isImporting}
              <HugeiconsIcon
                icon={Loading03Icon}
                size={14}
                strokeWidth={2}
                class="animate-spin"
                data-icon="inline-start"
                aria-hidden="true"
              />
            {/if}
            Import from file
          </Button>
        </div>
      </TabsContent>
    </Tabs>

    {#if result}
      <div
        class="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/30 p-3"
      >
        <p
          class="flex items-center gap-1.5 text-sm font-semibold text-foreground"
        >
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            size={15}
            strokeWidth={2}
            class="text-emerald-500"
            aria-hidden="true"
          />
          {result.added} added · {result.updated} updated
        </p>
        {#if result.unmatched > 0}
          <p
            class="flex items-start gap-1.5 text-xs text-muted-foreground"
            role="status"
          >
            <HugeiconsIcon
              icon={Alert02Icon}
              size={13}
              strokeWidth={2}
              class="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            {result.unmatched} of {result.total} could not be matched to a catalog
            title — usually very old or unlisted entries. The rest are in your library
            now.
          </p>
        {/if}
      </div>
    {/if}
  </DialogContent>
</Dialog>
