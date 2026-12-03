<script lang="ts">
  /**
   * Account & security, rendered by us.
   *
   * This replaces Clerk's hosted `<UserProfile>`, which shipped its own chrome,
   * its own styling and a second copy of the profile form (name, avatar) inside a
   * page that already has one. Everything here talks to our own API/actions,
   * which in turn call Clerk's Backend API — Clerk stays the identity provider,
   * not the interface.
   */
  import { onMount } from "svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    CheckmarkCircle02Icon,
    Delete02Icon,
    Loading03Icon,
    SecurityCheckIcon,
  } from "@hugeicons/core-free-icons"
  import { actions } from "astro:actions"
  import { isClerkAPIResponseError } from "@clerk/shared/error"
  import type { EmailAddressResource } from "@clerk/shared/types"
  import { toast } from "svelte-sonner"
  import { userStore } from "@/lib/clerk-client"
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
  import { Skeleton } from "@/lib/components/ui/skeleton"

  interface AccountData {
    emails: Array<{
      id: string
      email: string
      verified: boolean
      primary: boolean
    }>
    createdAt: number | null
    lastSignInAt: number | null
    passwordEnabled: boolean
    twoFactorEnabled: boolean
    sessions: Array<{
      id: string
      current: boolean
      browser: string | null
      device: string | null
      location: string | null
      lastActiveAt: number | null
    }>
  }

  let account = $state<AccountData | null>(null)
  let loading = $state(true)
  let loadError = $state("")

  let currentPassword = $state("")
  let newPassword = $state("")
  let confirmPassword = $state("")
  let savingPassword = $state(false)

  let newEmail = $state("")
  let pendingEmail = $state<EmailAddressResource | null>(null)
  let emailCode = $state("")
  let emailStep = $state<"idle" | "sent">("idle")
  let savingEmail = $state(false)

  function describeClientError(error: unknown, fallback: string): string {
    if (isClerkAPIResponseError(error)) {
      const detail =
        error.errors?.[0]?.longMessage ?? error.errors?.[0]?.message
      if (detail) return detail
    }
    return error instanceof Error ? error.message : fallback
  }

  let revoking = $state(false)

  const primaryEmail = $derived(
    account?.emails.find((email) => email.primary) ?? account?.emails[0] ?? null
  )

  function formatDate(value: number | null): string {
    if (!value) return "—"
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))
  }

  async function load() {
    loading = true
    loadError = ""
    try {
      const response = await fetch("/api/account")
      if (!response.ok) throw new Error("Could not load your account details")
      account = (await response.json()) as AccountData
    } catch (error) {
      loadError =
        error instanceof Error ? error.message : "Could not load your account"
    } finally {
      loading = false
    }
  }

  onMount(() => {
    void load()
  })

  async function savePassword() {
    if (savingPassword) return
    if (newPassword.length < 8) {
      toast.error("Password too short", {
        description: "Use at least 8 characters.",
      })
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match")
      return
    }
    savingPassword = true
    try {
      const { error } = await actions.account.changePassword({
        currentPassword,
        newPassword,
      })
      if (error) throw new Error(error.message)
      currentPassword = ""
      newPassword = ""
      confirmPassword = ""
      toast.success("Password updated")
    } catch (error) {
      toast.error("Could not change password", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      savingPassword = false
    }
  }

  async function sendEmailCode() {
    const user = $userStore
    if (savingEmail || !newEmail.trim() || !user) return
    savingEmail = true
    try {
      const created = await user.createEmailAddress({ email: newEmail.trim() })
      await created.prepareVerification({ strategy: "email_code" })
      pendingEmail = created
      emailStep = "sent"
      toast.success("Verification sent", {
        description: `Check ${newEmail.trim()} for a code.`,
      })
    } catch (error) {
      toast.error("Could not start email change", {
        description: describeClientError(error, "Please try again."),
      })
    } finally {
      savingEmail = false
    }
  }

  async function confirmEmailCode() {
    const user = $userStore
    if (savingEmail || !emailCode.trim() || !pendingEmail || !user) return
    savingEmail = true
    try {
      const verified = await pendingEmail.attemptVerification({
        code: emailCode.trim(),
      })
      if (verified.verification?.status !== "verified") {
        throw new Error("Verification did not complete. Please check the code.")
      }
      await user.update({ primaryEmailAddressId: verified.id })
      await user.reload()
      pendingEmail = null
      emailStep = "idle"
      emailCode = ""
      newEmail = ""
      toast.success("Email updated")
      await load()
    } catch (error) {
      toast.error("Could not verify that code", {
        description: describeClientError(error, "Please try again."),
      })
    } finally {
      savingEmail = false
    }
  }

  async function cancelEmailChange() {
    const draft = pendingEmail
    pendingEmail = null
    emailStep = "idle"
    emailCode = ""
    if (draft && draft.verification?.status !== "verified") {
      await draft.destroy().catch(() => {})
    }
  }

  async function signOutOthers() {
    revoking = true
    try {
      const { data, error } = await actions.account.revokeOtherSessions()
      if (error) throw new Error(error.message)
      toast.success("Signed out other devices", {
        description: `${data.revoked} session${data.revoked === 1 ? "" : "s"} revoked.`,
      })
      await load()
    } catch (error) {
      toast.error("Could not sign out other devices", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      revoking = false
    }
  }

  async function revokeOne(sessionId: string) {
    try {
      const { error } = await actions.account.revokeSession({ sessionId })
      if (error) throw new Error(error.message)
      toast.success("Session revoked")
      await load()
    } catch (error) {
      toast.error("Could not revoke that session", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    }
  }
</script>

<div class="flex flex-col gap-6">
  <Card>
    <CardHeader>
      <CardTitle>Identity</CardTitle>
      <CardDescription>
        The email you sign in with. Changing it requires a code sent to the new
        address.
      </CardDescription>
    </CardHeader>
    <CardContent>
      {#if loading}
        <div class="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon
            icon={Loading03Icon}
            size={15}
            strokeWidth={2}
            class="animate-spin"
            aria-hidden="true"
          />
          Loading account…
        </div>
      {:else if loadError}
        <p class="text-sm text-destructive" role="alert">{loadError}</p>
      {:else if account}
        <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-xs font-medium text-muted-foreground">Email</dt>
            <dd
              class="flex items-center gap-2 text-sm font-semibold text-foreground"
            >
              <span class="min-w-0 truncate">{primaryEmail?.email ?? "—"}</span>
              {#if primaryEmail?.verified}
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={14}
                  strokeWidth={2}
                  class="shrink-0 text-emerald-500"
                  aria-label="Verified"
                />
              {/if}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-xs font-medium text-muted-foreground">
              Member since
            </dt>
            <dd class="text-sm text-foreground">
              {formatDate(account.createdAt)}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-xs font-medium text-muted-foreground">
              Last sign-in
            </dt>
            <dd class="text-sm text-foreground">
              {formatDate(account.lastSignInAt)}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-xs font-medium text-muted-foreground">
              Two-factor authentication
            </dt>
            <dd class="text-sm text-foreground">
              {account.twoFactorEnabled ? "Enabled" : "Not enabled"}
            </dd>
          </div>
        </dl>
      {/if}
    </CardContent>
  </Card>

  <Card>
    <CardHeader>
      <CardTitle>Change email</CardTitle>
      <CardDescription>
        We send a code to the new address. It only becomes your sign-in email
        once the code is confirmed, so a typo cannot lock you out.
      </CardDescription>
    </CardHeader>
    <CardContent>
      {#if emailStep === "idle"}
        <div class="flex flex-col gap-4">
          <Field>
            <FieldLabel for="new-email">New email address</FieldLabel>
            <div class="flex gap-2">
              <Input
                id="new-email"
                type="email"
                bind:value={newEmail}
                placeholder="you@example.com"
                autocomplete="email"
              />
              <Button
                onclick={() => void sendEmailCode()}
                disabled={!newEmail.trim() || savingEmail}
              >
                Send code
              </Button>
            </div>
          </Field>
        </div>
      {:else}
        <div class="flex flex-col gap-4">
          <Field>
            <FieldLabel for="email-code">
              Code sent to {newEmail}
            </FieldLabel>
            <div class="flex gap-2">
              <Input
                id="email-code"
                bind:value={emailCode}
                placeholder="123456"
                autocomplete="one-time-code"
                inputmode="numeric"
              />
              <Button
                onclick={() => void confirmEmailCode()}
                disabled={!emailCode.trim() || savingEmail}
              >
                Confirm
              </Button>
            </div>
          </Field>
          <Button
            variant="ghost"
            class="self-start"
            onclick={() => void cancelEmailChange()}
          >
            Cancel
          </Button>
        </div>
      {/if}
    </CardContent>
  </Card>

  {#if account?.passwordEnabled}
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          Your current password is checked before the new one is saved.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field>
            <FieldLabel for="current-password">Current</FieldLabel>
            <Input
              id="current-password"
              type="password"
              bind:value={currentPassword}
              autocomplete="current-password"
            />
          </Field>
          <Field>
            <FieldLabel for="new-password">New</FieldLabel>
            <Input
              id="new-password"
              type="password"
              bind:value={newPassword}
              autocomplete="new-password"
            />
          </Field>
          <Field>
            <FieldLabel for="confirm-password">Confirm new</FieldLabel>
            <Input
              id="confirm-password"
              type="password"
              bind:value={confirmPassword}
              autocomplete="new-password"
            />
          </Field>
        </div>
        <div class="mt-4 flex justify-end">
          <Button
            onclick={() => void savePassword()}
            disabled={!currentPassword || !newPassword || savingPassword}
          >
            {#if savingPassword}
              <HugeiconsIcon
                icon={Loading03Icon}
                size={14}
                strokeWidth={2}
                class="animate-spin"
                data-icon="inline-start"
                aria-hidden="true"
              />
            {/if}
            Update password
          </Button>
        </div>
      </CardContent>
    </Card>
  {/if}

  <Card>
    <CardHeader>
      <CardTitle>Active sessions</CardTitle>
      <CardDescription>
        Devices currently signed in to your account. Signing out elsewhere keeps
        this browser signed in.
      </CardDescription>
    </CardHeader>
    <CardContent>
      {#if loading}
        <Skeleton class="h-16 rounded-xl" />
      {:else if account && account.sessions.length > 0}
        <ul class="flex flex-col divide-y divide-border/50">
          {#each account.sessions as session (session.id)}
            <li class="flex items-center justify-between gap-3 py-2.5">
              <div class="flex min-w-0 flex-col">
                <span
                  class="flex items-center gap-2 text-sm font-semibold text-foreground"
                >
                  {[session.browser, session.device]
                    .filter(Boolean)
                    .join(" · ") || "Unknown device"}
                  {#if session.current}
                    <span
                      class="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-primary uppercase"
                    >
                      This device
                    </span>
                  {/if}
                </span>
                <span class="truncate text-xs text-muted-foreground">
                  {session.location ?? "Unknown location"} · active
                  {formatDate(session.lastActiveAt)}
                </span>
              </div>
              {#if !session.current}
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Sign out this session"
                  onclick={() => void revokeOne(session.id)}
                >
                  Revoke
                </Button>
              {/if}
            </li>
          {/each}
        </ul>
        <div class="mt-4 flex justify-end">
          <Button
            variant="outline"
            onclick={() => void signOutOthers()}
            disabled={revoking || account.sessions.length < 2}
          >
            <HugeiconsIcon
              icon={SecurityCheckIcon}
              size={14}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Sign out other devices
          </Button>
        </div>
      {:else}
        <p class="text-sm text-muted-foreground">No active sessions found.</p>
      {/if}
    </CardContent>
  </Card>

  <p class="flex items-start gap-2 text-xs text-muted-foreground">
    <HugeiconsIcon
      icon={Delete02Icon}
      size={13}
      strokeWidth={2}
      class="mt-0.5 shrink-0"
      aria-hidden="true"
    />
    Deleting your account permanently removes your sign-in identity, library and profile.
    It lives in the Danger Zone tab.
  </p>
</div>
