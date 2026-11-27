<script lang="ts" module>
  export type SettingsTab =
    | "profile"
    | "account"
    | "showcase"
    | "connections"
    | "preferences"
    | "danger"
</script>

<script lang="ts">
  import { untrack } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Add01Icon,
    ArrowUpRight01Icon,
    Cancel01Icon,
    Delete02Icon,
    FloppyDiskIcon,
    Link01Icon,
    Loading03Icon,
    PaintBoardIcon,
    PinIcon,
    Search01Icon,
    SecurityCheckIcon,
    UserIcon,
  } from "@hugeicons/core-free-icons"
  import { toast } from "svelte-sonner"
  import { z } from "zod"
  import { actions } from "astro:actions"
  import { Button } from "@/lib/components/ui/button"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } from "@/lib/components/ui/dialog"
  import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
  } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import { Badge } from "@/lib/components/ui/badge"
  import Image from "@/components/ui/image.svelte"
  import MarkdownEditor from "@/components/ui/markdown-editor.svelte"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import ThemeSegmentedToggle from "@/components/layout/theme-segmented-toggle.svelte"
  import {
    isLoadedStore,
    signOut,
    userProfile,
    userStore,
  } from "@/lib/clerk-client"
  import { fetchBatchAnime, fetchMyProfile, searchCatalog } from "@/lib/api"
  import type { UserProfile } from "@/lib/db/schema"
  import type { Anime } from "@/lib/types/anime"
  import { cn } from "@/lib/utils"

  interface ProfileState {
    handle: string
    displayName: string
    avatarUrl: string
    bannerUrl: string
    bio: string
    anilistUsername: string
    malUsername: string
    pinnedAnimeIds: number[]
    isPublic: boolean
  }

  const initialProfileState: ProfileState = {
    handle: "",
    displayName: "",
    avatarUrl: "",
    bannerUrl: "",
    bio: "",
    isPublic: true,
    anilistUsername: "",
    malUsername: "",
    pinnedAnimeIds: [],
  }

  const profileSchema = z.compile(
    z.object({
      displayName: z.string().min(1, "Display Name is required"),
      avatarUrl: z.string().optional().or(z.literal("")),
      bannerUrl: z.string().optional().or(z.literal("")),
    })
  )

  const MAX_PINS = 6

  const tabs: Array<{
    id: SettingsTab
    label: string
    description: string
    icon: typeof UserIcon
  }> = [
    {
      id: "profile",
      label: "Profile",
      description: "Public identity, handle & bio",
      icon: UserIcon,
    },
    {
      id: "account",
      label: "Account & Security",
      description: "Emails, password & authentication",
      icon: SecurityCheckIcon,
    },
    {
      id: "showcase",
      label: "Pinned Anime",
      description: "Feature top anime on your profile",
      icon: PinIcon,
    },
    {
      id: "connections",
      label: "Trackers & Sync",
      description: "AniList & MyAnimeList integration",
      icon: Link01Icon,
    },
    {
      id: "preferences",
      label: "Preferences",
      description: "Theme mode & library visibility",
      icon: PaintBoardIcon,
    },
    {
      id: "danger",
      label: "Danger Zone",
      description: "Delete all stored account data",
      icon: Delete02Icon,
    },
  ]

  let { defaultTab = "profile" }: { defaultTab?: SettingsTab } = $props()

  const signedIn = $derived(Boolean($userStore))
  const isLoaded = $derived($isLoadedStore)

  let activeTab = $state<SettingsTab>(untrack(() => defaultTab))
  let form = $state<ProfileState>({ ...initialProfileState })
  let baseline = $state("")
  let fieldErrors = $state<Record<string, string>>({})
  let isSaving = $state(false)
  let profileData = $state<UserProfile | null>(null)

  let pinSearch = $state("")
  let debouncedSearch = $state("")
  let searchResults = $state<Anime[]>([])
  let isFetching = $state(false)
  let pinnedDetails = $state<Anime[]>([])

  let confirmOpen = $state(false)
  let confirmText = $state("")
  let isDeleting = $state(false)

  const hasChanges = $derived(
    baseline !== "" && JSON.stringify(form) !== baseline
  )
  const canDelete = $derived(confirmText.trim().toUpperCase() === "DELETE")

  $effect(() => {
    if (!signedIn) return
    const controller = new AbortController()
    fetchMyProfile(controller.signal)
      .then((result) => {
        profileData = result
      })
      .catch(() => {})
    return () => controller.abort()
  })

  // Seed the form from the stored profile, falling back to the Clerk account
  // for users who have never saved a profile.
  $effect(() => {
    const profile = profileData
    const user = $userStore

    let payload: Partial<ProfileState> | null = null

    if (profile) {
      payload = {
        handle: profile.handle || "",
        displayName: profile.displayName || "",
        avatarUrl: profile.avatarUrl || "",
        bannerUrl: profile.bannerUrl || "",
        bio: profile.bio || "",
        isPublic: profile.isPublic,
        anilistUsername: profile.anilistUsername || "",
        malUsername: profile.malUsername || "",
        pinnedAnimeIds: profile.pinnedAnimeIds || [],
      }
    } else if (user) {
      const userHandle = (user.username || user.id.slice(-8)).toLowerCase()
      const userDisplayName =
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        user.username ||
        "User"
      payload = {
        handle: userHandle,
        displayName: userDisplayName,
        avatarUrl: user.imageUrl || "",
        isPublic: true,
      }
    }

    if (!payload) return

    untrack(() => {
      Object.assign(form, payload)
      baseline = JSON.stringify({ ...initialProfileState, ...payload })
      fieldErrors = {}
    })
  })

  $effect(() => {
    const timer = setTimeout(() => {
      debouncedSearch = pinSearch.trim()
    }, 300)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    const query = debouncedSearch
    if (query.length < 2) {
      searchResults = []
      return
    }

    const controller = new AbortController()
    isFetching = true
    searchCatalog(query, controller.signal)
      .then((items) => {
        searchResults = items.slice(0, 6)
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) isFetching = false
      })

    return () => controller.abort()
  })

  $effect(() => {
    const ids = form.pinnedAnimeIds
    if (ids.length === 0) {
      pinnedDetails = []
      return
    }

    const controller = new AbortController()
    fetchBatchAnime(ids, controller.signal)
      .then((items) => {
        pinnedDetails = items
      })
      .catch(() => {})
    return () => controller.abort()
  })

  function validateForm() {
    const result = profileSchema.safeParse({
      displayName: form.displayName.trim(),
      avatarUrl: form.avatarUrl.trim(),
      bannerUrl: form.bannerUrl.trim(),
    })

    if (!result.success) {
      const errors: Record<string, string> = {}
      const flattened = z.flattenError(result.error)
      for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
        if (messages.length > 0) {
          errors[key] = messages[0]!
        }
      }
      fieldErrors = errors
      toast.error("Validation Error", {
        description:
          Object.values(errors)[0] || "Please correct the invalid fields.",
      })
      return false
    }

    fieldErrors = {}
    return true
  }

  async function saveProfile() {
    if (!validateForm() || isSaving) return
    isSaving = true
    try {
      const { error } = await actions.profile.update({
        handle: form.handle.trim().toLowerCase(),
        displayName: form.displayName.trim(),
        avatarUrl: form.avatarUrl.trim() || null,
        bannerUrl: form.bannerUrl.trim() || null,
        bio: form.bio.trim() || null,
        isPublic: form.isPublic,
        anilistUsername: form.anilistUsername.trim() || null,
        malUsername: form.malUsername.trim() || null,
        pinnedAnimeIds: form.pinnedAnimeIds,
      })
      if (error) throw new Error(error.message)

      toast.success("Settings Saved", {
        description:
          "Your profile and preferences are synced live across Yozora.",
      })
      baseline = JSON.stringify(form)
    } catch (error) {
      toast.error("Failed to Save Settings", {
        description:
          error instanceof Error ? error.message : "An error occurred.",
      })
    } finally {
      isSaving = false
    }
  }

  async function handleTabSelect(tabId: SettingsTab) {
    activeTab = tabId
    const { navigate } = await import("astro:transitions/client")
    navigate(`/settings/profile?tab=${tabId}`, { history: "replace" })
  }

  function addPin(id: number) {
    if (
      form.pinnedAnimeIds.includes(id) ||
      form.pinnedAnimeIds.length >= MAX_PINS
    )
      return
    form.pinnedAnimeIds = [...form.pinnedAnimeIds, id]
    pinSearch = ""
  }

  function removePin(id: number) {
    form.pinnedAnimeIds = form.pinnedAnimeIds.filter((pin) => pin !== id)
  }

  async function deleteAll() {
    isDeleting = true
    try {
      const { data, error } = await actions.profile.deleteData()
      if (error) throw new Error(error.message)
      toast.success("All Data Deleted", {
        description: `${data.deletedEntries} entries and ${data.deletedCollections} collections were permanently removed.`,
      })
      confirmOpen = false
      confirmText = ""
      await signOut()
    } catch (error) {
      toast.error("Deletion Failed", {
        description:
          error instanceof Error ? error.message : "Deletion failed.",
      })
    } finally {
      isDeleting = false
    }
  }

  /** Strips markdown syntax for a plain-text preview line. */
  function previewText(markdown: string) {
    return markdown
      .replace(/[#*_`~>[\]()!-]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  }

  const clerkAppearance = {
    elements: {
      rootBox: "w-full",
      cardBox: "w-full max-w-full shadow-none border-0 bg-transparent",
      navbar: "border-r border-border/40",
      navbarButton:
        "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    },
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

{#snippet saveRow(label: string)}
  <div
    class="flex items-center justify-end gap-3 border-t border-border/50 pt-5"
  >
    <div class="mr-auto">
      {#if hasChanges}
        <Badge variant="outline">Unsaved changes</Badge>
      {/if}
    </div>
    <Button type="submit" size="hero" disabled={isSaving}>
      <HugeiconsIcon
        icon={isSaving ? Loading03Icon : FloppyDiskIcon}
        size={16}
        strokeWidth={2}
        class={isSaving ? "animate-spin" : ""}
        data-icon="inline-start"
        aria-hidden="true"
      />
      {label}
    </Button>
  </div>
{/snippet}

{#snippet sectionHeading(title: string, description: string)}
  <div>
    <h2 class="text-lg font-bold tracking-tight text-foreground">{title}</h2>
    <p class="text-xs text-muted-foreground">{description}</p>
  </div>
{/snippet}

{#snippet publicInfoCard()}
  <Card>
    <CardHeader>
      <CardTitle>Public Information</CardTitle>
      <CardDescription>
        Your public handle, display name, and visual branding on Yozora.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <FieldGroup>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel for="handle">Handle (profile URL)</FieldLabel>
            <div class="relative">
              <span
                class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground"
              >
                @
              </span>
              <Input
                id="handle"
                value={form.handle}
                oninput={(event) => {
                  const input = event.currentTarget
                  const clean = input.value
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]/g, "")
                  input.value = clean
                  form.handle = clean
                }}
                placeholder="e.g. saksham"
                maxlength={30}
                class="pl-7"
              />
            </div>
            <p class="text-xs text-muted-foreground">
              Letters, numbers, dashes and underscores only. Changing this
              breaks existing links to your profile.
            </p>
          </Field>

          <Field>
            <FieldLabel for="displayName">Display Name</FieldLabel>
            <Input
              id="displayName"
              bind:value={form.displayName}
              placeholder="e.g. Saksham"
              autocomplete="name"
              required
            />
            {#if fieldErrors.displayName}
              <FieldError>{fieldErrors.displayName}</FieldError>
            {/if}
          </Field>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel for="avatarUrl">Avatar URL</FieldLabel>
            <Input
              id="avatarUrl"
              type="url"
              bind:value={form.avatarUrl}
              placeholder="https://..."
              autocomplete="photo"
            />
            {#if fieldErrors.avatarUrl}
              <FieldError>{fieldErrors.avatarUrl}</FieldError>
            {/if}
          </Field>

          <Field>
            <FieldLabel for="bannerUrl">Banner URL</FieldLabel>
            <Input
              id="bannerUrl"
              type="url"
              bind:value={form.bannerUrl}
              placeholder="https://..."
            />
            {#if fieldErrors.bannerUrl}
              <FieldError>{fieldErrors.bannerUrl}</FieldError>
            {/if}
          </Field>
        </div>
      </FieldGroup>
    </CardContent>
  </Card>
{/snippet}

{#snippet livePreview()}
  <Card>
    <CardHeader>
      <CardTitle>Live Preview</CardTitle>
      <CardDescription>
        A quick look at what visitors see on your public profile.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <div
        class="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs"
      >
        <div class="relative h-24 overflow-hidden bg-muted sm:h-32">
          {#if form.bannerUrl}
            <Image
              src={form.bannerUrl}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, 640px"
              class="object-cover object-center"
            />
          {:else}
            <div
              class="size-full bg-linear-to-br from-primary/30 via-accent/50 to-secondary"
            ></div>
          {/if}
          <div
            class="absolute inset-0 bg-linear-to-t from-card via-card/20 to-transparent"
          ></div>
        </div>

        <div class="-mt-8 flex items-end gap-3 px-4 pb-4 sm:px-5">
          <div
            class="relative size-16 shrink-0 overflow-hidden rounded-2xl border-4 border-card bg-muted shadow-md"
          >
            {#if form.avatarUrl}
              <Image
                src={form.avatarUrl}
                alt={form.displayName || "Avatar preview"}
                fill
                unoptimized
                sizes="64px"
                class="object-cover"
              />
            {:else}
              <div
                class="flex size-full items-center justify-center bg-primary/10 text-lg font-black text-primary"
              >
                {(form.displayName || "U").slice(0, 1).toUpperCase()}
              </div>
            {/if}
          </div>
          <div class="min-w-0 flex-1 pb-1">
            <p class="truncate text-lg leading-tight font-bold text-foreground">
              {form.displayName || "Your Display Name"}
            </p>
            <p class="truncate font-mono text-xs text-muted-foreground">
              @{form.handle || "handle"}
            </p>
          </div>
        </div>

        {#if form.bio.trim()}
          <p
            class="line-clamp-2 border-t border-border/40 px-4 py-3 text-xs text-muted-foreground sm:px-5"
          >
            {previewText(form.bio)}
          </p>
        {/if}
      </div>
    </CardContent>
  </Card>
{/snippet}

{#snippet bioCard()}
  <Card>
    <CardHeader>
      <CardTitle>About You (Bio)</CardTitle>
      <CardDescription>
        Share your favorite genres, anime milestones, or a short markdown
        biography.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <MarkdownEditor
        bind:value={form.bio}
        placeholder="Write your anime bio in Markdown... (e.g. **Favorite Series**: Steins;Gate)"
        minHeight="140px"
        maxLength={2000}
      />
    </CardContent>
  </Card>
{/snippet}

{#snippet integrationsCard()}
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
{/snippet}

{#snippet privacyCard()}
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
{/snippet}

{#snippet appearanceCard()}
  <Card>
    <CardHeader>
      <CardTitle>Appearance &amp; Theme</CardTitle>
      <CardDescription>
        Select your preferred color theme or sync with system preferences.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <div
        class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
      >
        <span class="text-sm font-medium text-foreground">Theme Mode</span>
        <ThemeSegmentedToggle />
      </div>
    </CardContent>
  </Card>
{/snippet}

{#snippet pinnedAnimeCard()}
  <Card>
    <CardHeader>
      <CardTitle>
        <span class="flex items-center gap-2">
          <HugeiconsIcon
            icon={PinIcon}
            size={16}
            strokeWidth={2}
            class="text-primary"
            aria-hidden="true"
          />
          Pinned Anime
        </span>
      </CardTitle>
      <CardDescription>
        Feature up to {MAX_PINS} anime at the top of your public profile — your all-time
        favorites, current obsessions, or recommendations.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <div class="flex flex-col gap-4">
        {#if form.pinnedAnimeIds.length > 0}
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {#each form.pinnedAnimeIds as id, index (id)}
              {@const detail = pinnedDetails.find((item) => item.id === id)}
              <div
                class="relative flex items-center gap-2.5 rounded-xl border border-border/50 bg-muted/30 p-2"
              >
                <div
                  class="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
                >
                  {#if detail}
                    <Image
                      src={detail.coverMedium || detail.cover}
                      alt={detail.title}
                      fill
                      unoptimized
                      sizes="48px"
                      class="object-cover"
                    />
                  {:else}
                    <div
                      class="flex size-full items-center justify-center font-mono text-xs font-bold text-muted-foreground"
                    >
                      {index + 1}
                    </div>
                  {/if}
                </div>
                <span
                  class="line-clamp-2 min-w-0 text-xs font-semibold text-foreground"
                >
                  {detail?.title || `Anime #${id}`}
                </span>
                <button
                  type="button"
                  onclick={() => removePin(id)}
                  aria-label={`Remove ${detail?.title || "anime"} from pins`}
                  class="absolute top-1 right-1 flex size-5 cursor-pointer items-center justify-center rounded-full border border-border/50 bg-background/80 text-muted-foreground hover:text-destructive"
                >
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>
              </div>
            {/each}
          </div>
        {/if}

        {#if form.pinnedAnimeIds.length < MAX_PINS}
          <Field>
            <FieldLabel for="pinned-search">Search anime to pin</FieldLabel>
            <div class="relative">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                strokeWidth={2}
                class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="pinned-search"
                bind:value={pinSearch}
                placeholder="e.g. Steins;Gate, Frieren…"
                autocomplete="off"
                class="pl-9"
              />
            </div>
          </Field>
        {/if}

        {#if debouncedSearch.length >= 2 && form.pinnedAnimeIds.length < MAX_PINS}
          <div
            class="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/50 bg-background/60"
          >
            {#if isFetching && searchResults.length === 0}
              <div
                class="flex items-center gap-2 p-3 text-xs text-muted-foreground"
              >
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={14}
                  strokeWidth={2}
                  class="animate-spin"
                  aria-hidden="true"
                />
                Searching…
              </div>
            {:else if searchResults.length === 0}
              <div class="p-3 text-xs text-muted-foreground">
                No results found.
              </div>
            {:else}
              {#each searchResults as result (result.id)}
                <button
                  type="button"
                  onclick={() => addPin(result.id)}
                  disabled={form.pinnedAnimeIds.includes(result.id)}
                  class="flex w-full cursor-pointer items-center gap-3 p-2 text-left transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div
                    class="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted"
                  >
                    {#if result.coverMedium || result.cover}
                      <Image
                        src={result.coverMedium || result.cover}
                        alt={result.title}
                        fill
                        unoptimized
                        sizes="40px"
                        class="object-cover"
                      />
                    {/if}
                  </div>
                  <span
                    class="min-w-0 flex-1 truncate text-xs font-semibold text-foreground"
                  >
                    {result.title}
                    {#if result.year}
                      <span class="ml-1.5 font-normal text-muted-foreground">
                        ({result.year})
                      </span>
                    {/if}
                  </span>
                  <HugeiconsIcon
                    icon={Add01Icon}
                    size={16}
                    strokeWidth={2}
                    class="shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    </CardContent>
  </Card>
{/snippet}

{#snippet dangerZoneCard()}
  <Card variant="destructive">
    <CardHeader>
      <CardTitle>
        <span class="flex items-center gap-2 text-destructive">
          <HugeiconsIcon
            icon={Delete02Icon}
            size={16}
            strokeWidth={2}
            aria-hidden="true"
          />
          Danger Zone
        </span>
      </CardTitle>
      <CardDescription>
        Permanently delete your entire Yozora presence: every library entry,
        episode progress, collection, and your public profile. This cannot be
        undone.
      </CardDescription>
    </CardHeader>

    <CardContent>
      <Button
        type="button"
        variant="destructive"
        size="hero"
        onclick={() => (confirmOpen = true)}
      >
        <HugeiconsIcon
          icon={Delete02Icon}
          size={16}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden="true"
        />
        Delete All My Data
      </Button>
    </CardContent>
  </Card>

  <Dialog bind:open={confirmOpen}>
    <DialogContent class="max-w-md">
      <DialogHeader>
        <DialogTitle>Delete everything?</DialogTitle>
        <DialogDescription>
          This permanently removes all anime entries, episode progress,
          collections, and your public profile. There is no undo.
        </DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel for="delete-confirm">
          Type
          <span class="font-mono font-bold text-destructive">DELETE</span> to confirm
        </FieldLabel>
        <Input
          id="delete-confirm"
          bind:value={confirmText}
          placeholder="DELETE"
          autocomplete="off"
        />
      </Field>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onclick={() => (confirmOpen = false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={!canDelete || isDeleting}
          onclick={() => void deleteAll()}
        >
          <HugeiconsIcon
            icon={isDeleting ? Loading03Icon : Delete02Icon}
            size={16}
            strokeWidth={2}
            class={isDeleting ? "animate-spin" : ""}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Delete Forever
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
{/snippet}

{#if !isLoaded}
  <div class="container mx-auto flex max-w-5xl justify-center px-4 py-24">
    <HugeiconsIcon
      icon={Loading03Icon}
      size={32}
      strokeWidth={2}
      class="animate-spin text-muted-foreground"
      aria-hidden="true"
    />
  </div>
{:else if !signedIn}
  <div class="container mx-auto max-w-5xl px-4 py-24 text-center sm:px-6">
    <HugeiconsIcon
      icon={SecurityCheckIcon}
      size={40}
      strokeWidth={1.5}
      class="mx-auto text-muted-foreground"
      aria-hidden="true"
    />
    <h2 class="mt-4 text-xl font-bold">Sign in required</h2>
    <p class="mt-1 text-sm text-muted-foreground">
      Sign in to manage your profile and settings.
    </p>
  </div>
{:else}
  <div class="container mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
    <div class="mb-8 flex flex-col gap-1.5">
      <h1 class="text-3xl font-black tracking-tight text-foreground">
        Settings
      </h1>
      <p class="text-sm text-muted-foreground">
        Public profile, account security, connected services, and preferences —
        all in one place.
      </p>
    </div>

    <div class="flex flex-col gap-8 md:flex-row">
      <aside
        class="no-scrollbar flex shrink-0 gap-1 overflow-x-auto pb-2 md:sticky md:top-24 md:w-56 md:flex-col md:self-start md:overflow-x-visible md:pb-0 lg:w-60"
      >
        {#each tabs as tab (tab.id)}
          {@const isSelected = activeTab === tab.id}
          {@const isDanger = tab.id === "danger"}
          <button
            type="button"
            onclick={() => void handleTabSelect(tab.id)}
            class={cn(
              "group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-all",
              isSelected
                ? isDanger
                  ? "bg-destructive/15 font-semibold text-destructive"
                  : "bg-muted font-semibold text-foreground shadow-xs"
                : isDanger
                  ? "text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <HugeiconsIcon
              icon={tab.icon}
              size={16}
              strokeWidth={2}
              class={cn(
                "shrink-0 transition-colors",
                isSelected
                  ? isDanger
                    ? "text-destructive"
                    : "text-primary"
                  : isDanger
                    ? "text-destructive/70"
                    : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
            <span class="min-w-0">
              <span class="block whitespace-nowrap">{tab.label}</span>
              <span
                class={cn(
                  "hidden truncate text-xs font-normal opacity-70 lg:block",
                  isSelected && "opacity-100"
                )}
              >
                {tab.description}
              </span>
            </span>
          </button>
        {/each}
      </aside>

      <main class="min-w-0 flex-1">
        {#if activeTab === "profile"}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              void saveProfile()
            }}
            class="flex flex-col gap-6"
          >
            {@render publicInfoCard()}
            {@render livePreview()}
            {@render bioCard()}
            {@render saveRow("Save Profile")}
          </form>
        {:else if activeTab === "account"}
          <div class="flex flex-col gap-4">
            {@render sectionHeading(
              "Account & Security",
              "Manage your email addresses, password, two-step verification, and authenticated sessions directly."
            )}

            <div
              class="overflow-hidden rounded-2xl border border-border/50 bg-card p-2 sm:p-4"
            >
              <div
                use:userProfile={{
                  routing: "hash",
                  appearance: clerkAppearance,
                }}
              ></div>
            </div>
          </div>
        {:else if activeTab === "showcase"}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              void saveProfile()
            }}
            class="flex flex-col gap-6"
          >
            {@render pinnedAnimeCard()}
            {@render saveRow("Save Pinned Anime")}
          </form>
        {:else if activeTab === "connections"}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              void saveProfile()
            }}
            class="flex flex-col gap-6"
          >
            {@render integrationsCard()}
            {@render saveRow("Save Trackers")}
          </form>
        {:else if activeTab === "preferences"}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              void saveProfile()
            }}
            class="flex flex-col gap-6"
          >
            {@render appearanceCard()}
            {@render privacyCard()}
            {@render saveRow("Save Preferences")}
          </form>
        {:else}
          {@render dangerZoneCard()}
        {/if}
      </main>
    </div>
  </div>
{/if}
