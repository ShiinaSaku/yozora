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
  import { createQuery } from "@tanstack/svelte-query"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    Delete02Icon,
    FloppyDiskIcon,
    Link01Icon,
    Loading03Icon,
    PaintBoardIcon,
    PinIcon,
    SecurityCheckIcon,
    UserIcon,
  } from "@hugeicons/core-free-icons"
  import { toast } from "svelte-sonner"
  import { z } from "zod"
  import { actions } from "astro:actions"
  import { Button } from "@/lib/components/ui/button"
  import { Badge } from "@/lib/components/ui/badge"
  import { isLoadedStore, signOut, userStore } from "@/lib/auth-client"
  import { fetchBatchAnime, fetchMyProfile, searchCatalog } from "@/lib/api"
  import { queryClient, queryKeys } from "@/lib/query/client"
  import { cn } from "@/lib/utils"
  import AppearanceCard from "./settings/appearance-card.svelte"
  import BioCard from "./settings/bio-card.svelte"
  import DangerZoneCard from "./settings/danger-zone-card.svelte"
  import IntegrationsCard from "./settings/integrations-card.svelte"
  import LivePreview from "./settings/live-preview.svelte"
  import PinnedAnimeCard from "./settings/pinned-anime-card.svelte"
  import PrivacyCard from "./settings/privacy-card.svelte"
  import PublicInfoCard from "./settings/public-info-card.svelte"
  import AccountCard from "./settings/account-card.svelte"
  import {
    initialProfileState,
    MAX_PINS,
    type ProfileState,
  } from "./settings/types"

  const profileSchema = z.compile(
    z.object({
      displayName: z.string().min(1, "Display Name is required"),
      avatarUrl: z.string().optional().or(z.literal("")),
      bannerUrl: z.string().optional().or(z.literal("")),
    })
  )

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

  let {
    defaultTab = "profile",
    emailEnabled = false,
  }: { defaultTab?: SettingsTab; emailEnabled?: boolean } = $props()

  const signedIn = $derived(Boolean($userStore))
  const isLoaded = $derived($isLoadedStore)

  let activeTab = $state<SettingsTab>(untrack(() => defaultTab))
  let form = $state<ProfileState>({ ...initialProfileState })
  let baseline = $state("")
  let fieldErrors = $state<Record<string, string>>({})
  let isSaving = $state(false)

  let pinSearch = $state("")
  let debouncedSearch = $state("")

  let confirmOpen = $state(false)
  let confirmText = $state("")
  let isDeleting = $state(false)

  const hasChanges = $derived(
    baseline !== "" && JSON.stringify(form) !== baseline
  )
  const canDelete = $derived(confirmText.trim().toUpperCase() === "DELETE")

  const profileQuery = createQuery(
    () => ({
      queryKey: queryKeys.profileMe,
      queryFn: ({ signal }) => fetchMyProfile(signal),
      enabled: signedIn,
      staleTime: 5 * 60_000,
    }),
    () => queryClient
  )
  const profileData = $derived(profileQuery.data ?? null)

  // Seed the form from the stored profile, falling back to the auth account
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
      const emailPrefix = user.email?.split("@")[0] ?? ""
      const userHandle = (
        emailPrefix.toLowerCase().replace(/[^a-z0-9_-]+/g, "") ||
        user.id.slice(-8)
      ).toLowerCase()
      const userDisplayName = user.name || emailPrefix || "User"
      payload = {
        handle: userHandle,
        displayName: userDisplayName,
        avatarUrl: user.image || "",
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

  const pinSearchQuery = createQuery(
    () => ({
      queryKey: queryKeys.search(debouncedSearch),
      queryFn: ({ signal }) => searchCatalog(debouncedSearch, signal),
      enabled: debouncedSearch.length >= 2,
      staleTime: 10 * 60_000,
      placeholderData: (prev) => prev,
    }),
    () => queryClient
  )

  const searchResults = $derived(
    debouncedSearch.length >= 2 ? (pinSearchQuery.data ?? []).slice(0, 6) : []
  )
  const isFetching = $derived(
    debouncedSearch.length >= 2 && pinSearchQuery.isFetching
  )

  const pinnedIdsKey = $derived(form.pinnedAnimeIds.join(","))
  const pinnedDetailsQuery = createQuery(
    () => ({
      queryKey: queryKeys.batchAnime(pinnedIdsKey),
      queryFn: ({ signal }) => fetchBatchAnime(form.pinnedAnimeIds, signal),
      enabled: form.pinnedAnimeIds.length > 0,
      staleTime: 10 * 60_000,
    }),
    () => queryClient
  )
  const pinnedDetails = $derived(
    form.pinnedAnimeIds.length > 0 ? (pinnedDetailsQuery.data ?? []) : []
  )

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
      void queryClient.invalidateQueries({ queryKey: queryKeys.profileMe })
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
            <PublicInfoCard {form} {fieldErrors} />
            <LivePreview {form} />
            <BioCard {form} />
            {@render saveRow("Save Profile")}
          </form>
        {:else if activeTab === "account"}
          <div class="flex flex-col gap-4">
            {@render sectionHeading(
              "Account & Security",
              "Manage your sign-in email, password, passkeys, and active sessions."
            )}
            <AccountCard {emailEnabled} />
          </div>
        {:else if activeTab === "showcase"}
          <form
            onsubmit={(event) => {
              event.preventDefault()
              void saveProfile()
            }}
            class="flex flex-col gap-6"
          >
            <PinnedAnimeCard
              {form}
              bind:pinSearch
              {debouncedSearch}
              {searchResults}
              {isFetching}
              {pinnedDetails}
              onAddPin={addPin}
              onRemovePin={removePin}
            />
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
            <IntegrationsCard {form} />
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
            <AppearanceCard />
            <PrivacyCard {form} />
            {@render saveRow("Save Preferences")}
          </form>
        {:else}
          <DangerZoneCard
            bind:confirmOpen
            bind:confirmText
            {isDeleting}
            {canDelete}
            onDelete={deleteAll}
          />
        {/if}
      </main>
    </div>
  </div>
{/if}
