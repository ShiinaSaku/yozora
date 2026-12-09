<script lang="ts">
  /**
   * Account & security management for Better Auth, rendered by us.
   *
   * Everything here talks to our own API/actions backed by Better Auth and
   * Drizzle rather than shipping external hosted account chrome.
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
  import { toast } from "svelte-sonner"
  import { authClient, refreshSession } from "@/lib/auth-client"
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
  import type { AccountOverview } from "@/lib/server/account"
  import PasskeysCard from "./passkeys-card.svelte"

  interface AccountData {
    passkeys: AccountOverview["passkeys"]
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

  let { emailEnabled = false }: { emailEnabled?: boolean } = $props()

  let account = $state<AccountData | null>(null)
  let loading = $state(true)
  let loadError = $state("")

  let currentPassword = $state("")
  let newPassword = $state("")
  let confirmPassword = $state("")
  let savingPassword = $state(false)

  let newEmail = $state("")
  let savingEmail = $state(false)
  let verificationAction = $state<"send" | "verify" | null>(null)
  let verificationEmail = $state("")
  let verificationCode = $state("")
  let verificationError = $state("")
  let emailStep = $state<"idle" | "authorize" | "confirm">("idle")
  let pendingEmail = $state("")
  let authorizeCode = $state("")
  let newEmailCode = $state("")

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

  /**
   * Changing the address takes two codes: one to the inbox that owns the
   * account, one to the new address. A stolen session alone cannot move the
   * account to an attacker-controlled inbox.
   */
  async function startEmailChange() {
    const current = primaryEmail?.email
    const trimmed = newEmail.trim()
    if (savingEmail || !primaryEmail?.verified || !current || !trimmed) return
    if (trimmed.toLowerCase() === current.toLowerCase()) {
      toast.error("That is already your email")
      return
    }
    savingEmail = true
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: current,
        type: "email-verification",
      })
      if (error) throw new Error(error.message)
      pendingEmail = trimmed
      authorizeCode = ""
      newEmailCode = ""
      emailStep = "authorize"
      toast.success("Code sent to your current email", {
        description: `We asked ${current} to approve the change.`,
      })
    } catch (error) {
      toast.error("Could not start the email change", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      savingEmail = false
    }
  }

  async function authorizeEmailChange() {
    if (savingEmail || !authorizeCode.trim()) return
    savingEmail = true
    try {
      const { error } = await authClient.emailOtp.requestEmailChange({
        newEmail: pendingEmail,
        otp: authorizeCode.trim(),
      })
      if (error) throw new Error(error.message)
      newEmailCode = ""
      emailStep = "confirm"
      toast.success("Code sent to the new address", {
        description: `Enter the code we sent to ${pendingEmail}.`,
      })
    } catch (error) {
      toast.error("That code did not work", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      savingEmail = false
    }
  }

  async function confirmEmailChange() {
    if (savingEmail || !newEmailCode.trim()) return
    savingEmail = true
    try {
      const { error } = await authClient.emailOtp.changeEmail({
        newEmail: pendingEmail,
        otp: newEmailCode.trim(),
      })
      if (error) throw new Error(error.message)
      emailStep = "idle"
      newEmail = ""
      pendingEmail = ""
      authorizeCode = ""
      newEmailCode = ""
      toast.success("Email updated")
      await refreshSession()
      await load()
    } catch (error) {
      toast.error("Could not update email", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      savingEmail = false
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

  async function sendVerification() {
    if (verificationAction || !primaryEmail || primaryEmail.verified) return
    const email = primaryEmail.email
    verificationAction = "send"
    verificationError = ""
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      })
      if (error) throw new Error(error.message)
      verificationEmail = email
      verificationCode = ""
      toast.success("Verification code sent")
    } catch (error) {
      verificationError =
        error instanceof Error && error.message
          ? error.message
          : "Could not send a verification code. Please try again."
    } finally {
      verificationAction = null
    }
  }

  async function confirmEmailVerification() {
    const otp = verificationCode.trim()
    if (
      verificationAction ||
      !primaryEmail ||
      primaryEmail.verified ||
      verificationEmail !== primaryEmail.email ||
      !/^\d{6}$/.test(otp)
    )
      return
    verificationAction = "verify"
    verificationError = ""
    try {
      const { error } = await authClient.emailOtp.verifyEmail({
        email: primaryEmail.email,
        otp,
      })
      if (error) throw new Error(error.message)
      verificationEmail = ""
      verificationCode = ""
      toast.success("Email verified")
      await Promise.all([refreshSession(), load()])
    } catch (error) {
      verificationError =
        error instanceof Error && error.message
          ? error.message
          : "Could not verify your email. Check the code or request a new one."
    } finally {
      verificationAction = null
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
        The email you sign in with. Changing it needs a code from your current
        inbox and one from the new address.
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
            {#if primaryEmail && !primaryEmail.verified}
              <dd class="text-xs text-muted-foreground">Not verified</dd>
            {/if}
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

  {#if emailEnabled && !loading && !loadError && primaryEmail && !primaryEmail.verified}
    <Card>
      <CardHeader>
        <CardTitle>Verify email</CardTitle>
        <CardDescription>
          Verify {primaryEmail.email} to sign in with an email code and recover your
          password.
        </CardDescription>
      </CardHeader>
      <CardContent class="flex flex-col gap-3">
        {#if verificationEmail === primaryEmail.email}
          <form
            class="flex flex-col gap-3"
            onsubmit={(event) => {
              event.preventDefault()
              void confirmEmailVerification()
            }}
          >
            <Field class="max-w-xs">
              <FieldLabel for="account-verification-code">
                Six-digit email code
              </FieldLabel>
              <Input
                id="account-verification-code"
                name="account-verification-code"
                type="text"
                inputmode="numeric"
                maxlength={6}
                autocomplete="one-time-code"
                bind:value={verificationCode}
                disabled={verificationAction !== null}
                class="min-h-11"
              />
            </Field>
            <div class="flex flex-wrap gap-2">
              <Button
                type="submit"
                class="min-h-11"
                disabled={verificationAction !== null ||
                  !/^\d{6}$/.test(verificationCode.trim())}
              >
                {verificationAction === "verify"
                  ? "Verifying…"
                  : "Verify email"}
              </Button>
              <Button
                type="button"
                variant="outline"
                class="min-h-11"
                disabled={verificationAction !== null}
                onclick={() => void sendVerification()}
              >
                {verificationAction === "send" ? "Sending…" : "Send a new code"}
              </Button>
            </div>
          </form>
        {:else}
          <div>
            <Button
              type="button"
              variant="outline"
              class="min-h-11"
              disabled={verificationAction !== null}
              onclick={() => void sendVerification()}
            >
              {verificationAction === "send"
                ? "Sending…"
                : "Send verification code"}
            </Button>
          </div>
        {/if}
        {#if verificationError}
          <p class="text-sm text-destructive" role="alert">
            {verificationError}
          </p>
        {/if}
      </CardContent>
    </Card>
  {/if}

  {#if emailEnabled && !loadError && primaryEmail?.verified}
    <Card>
      <CardHeader>
        <CardTitle>Change email</CardTitle>
        <CardDescription>
          Update the email address associated with your Yozora account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="flex flex-col gap-4">
          {#if emailStep === "idle"}
            <Field>
              <FieldLabel for="new-email">New email address</FieldLabel>
              <div class="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="new-email"
                  name="new-email"
                  type="email"
                  bind:value={newEmail}
                  placeholder="you@example.com"
                  autocomplete="email"
                />
                <Button
                  onclick={() => void startEmailChange()}
                  disabled={!newEmail.trim() || savingEmail}
                >
                  Send code
                </Button>
              </div>
              <p class="text-xs leading-relaxed text-muted-foreground">
                We email a code to your current address first, then to the new
                one. Both are required.
              </p>
            </Field>
          {:else if emailStep === "authorize"}
            <Field>
              <FieldLabel for="authorize-code">
                Code sent to {primaryEmail?.email ?? "your current email"}
              </FieldLabel>
              <div class="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="authorize-code"
                  name="authorize-code"
                  type="text"
                  inputmode="numeric"
                  maxlength={6}
                  autocomplete="one-time-code"
                  placeholder="000000"
                  class="font-mono tracking-[0.3em]"
                  bind:value={authorizeCode}
                />
                <Button
                  onclick={() => void authorizeEmailChange()}
                  disabled={!authorizeCode.trim() || savingEmail}
                >
                  Continue
                </Button>
              </div>
              <p class="text-xs leading-relaxed text-muted-foreground">
                This proves the change was requested from the inbox that owns
                the account.
              </p>
            </Field>
          {:else}
            <Field>
              <FieldLabel for="new-email-code">
                Code sent to {pendingEmail}
              </FieldLabel>
              <div class="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="new-email-code"
                  name="new-email-code"
                  type="text"
                  inputmode="numeric"
                  maxlength={6}
                  autocomplete="one-time-code"
                  placeholder="000000"
                  class="font-mono tracking-[0.3em]"
                  bind:value={newEmailCode}
                />
                <Button
                  onclick={() => void confirmEmailChange()}
                  disabled={!newEmailCode.trim() || savingEmail}
                >
                  Confirm
                </Button>
              </div>
            </Field>
          {/if}

          {#if emailStep !== "idle"}
            <button
              type="button"
              class="cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              onclick={() => {
                emailStep = "idle"
                pendingEmail = ""
                authorizeCode = ""
                newEmailCode = ""
              }}
            >
              Cancel and start over
            </button>
          {/if}
        </div>
      </CardContent>
    </Card>
  {/if}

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

  <PasskeysCard
    passkeys={account?.passkeys ?? []}
    {loading}
    {loadError}
    reload={load}
  />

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
                <span class="min-w-0 truncate text-xs text-muted-foreground">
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
