<script lang="ts">
  /**
   * The single sign-in / sign-up surface.
   *
   * Three ways in, one card: password, a 6-digit email code, or a magic link.
   * Password uses TanStack Form + zod like the rest of the app; the email flows
   * are two-step (address → code/link) and share the same submit/loading style.
   */
  import { createForm } from "@tanstack/svelte-form"
  import { onDestroy, onMount } from "svelte"
  import { AlertCircle, Eye, EyeOff, KeyRound, MailCheck } from "@lucide/svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { navigate } from "astro:transitions/client"
  import { toast } from "svelte-sonner"
  import { z } from "zod"
  import BrandIcon from "@/components/icons/brand-icon.svelte"
  import BrandLogo from "@/components/layout/brand-logo.svelte"
  import { authClient, refreshSession } from "@/lib/auth-client"
  import { safeAuthRedirect } from "@/lib/auth-redirect"
  import type { BrandIconName } from "@/lib/brand-icons"
  import {
    isConditionalMediationSupported,
    isPasskeyCancellation,
    isPasskeySupported,
  } from "@/lib/passkeys"
  import { Button } from "@/lib/components/ui/button"
  import * as Card from "@/lib/components/ui/card"
  import * as Field from "@/lib/components/ui/field"
  import * as Form from "@/lib/components/ui/form"
  import { Input } from "@/lib/components/ui/input"
  import { Separator } from "@/lib/components/ui/separator"
  import * as Tabs from "@/lib/components/ui/tabs"

  type SocialProvider = "google" | "twitter" | "github"
  type Method = "password" | "code" | "link"

  let {
    mode,
    redirectTo = "/",
    enabledProviders = [],
    emailEnabled = false,
  }: {
    mode: "sign-in" | "sign-up"
    redirectTo?: string
    enabledProviders?: SocialProvider[]
    /** False when no transactional email provider is configured. */
    emailEnabled?: boolean
  } = $props()

  const isSignUp = $derived(mode === "sign-up")
  const destination = $derived(safeAuthRedirect(redirectTo))

  function callbackURL() {
    return new URL(destination, window.location.origin).href
  }

  let method = $state<Method>("password")
  let submitError = $state("")
  let socialPending = $state<SocialProvider | null>(null)
  let showPassword = $state(false)
  let signUpSentTo = $state("")
  let needsVerificationEmail = $state("")
  let passkeyReady = $state(false)
  let passkeyPending = $state(false)

  /* ------------------------------- password ------------------------------- */

  const signInSchema = z.object({
    name: z.string(),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
  })

  const signUpSchema = z.object({
    name: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters.")
      .max(50, "Display name must be at most 50 characters."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
  })

  const passwordForm = createForm(() => ({
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
    validators: {
      onSubmit: isSignUp ? signUpSchema : signInSchema,
    },
    onSubmit: async ({ value }) => {
      submitError = ""
      needsVerificationEmail = ""
      try {
        if (isSignUp) {
          const { data, error } = await authClient.signUp.email({
            name: value.name.trim(),
            email: value.email.trim(),
            password: value.password,
            callbackURL: callbackURL(),
          })
          if (error) {
            submitError = error.message || "Could not create account."
            return
          }
          if (data?.token) {
            await refreshSession()
            toast.success("Welcome to Yozora")
            void navigate(destination)
            return
          }
          // If the server requires email confirmation, no session is available yet.
          signUpSentTo = value.email.trim()
          startCooldown()
          toast.success("Check your inbox", {
            description: `If that address is new, we sent a confirmation link to ${signUpSentTo}.`,
          })
          return
        }

        const { error } = await authClient.signIn.email({
          email: value.email.trim(),
          password: value.password,
          callbackURL: callbackURL(),
        })
        if (error) {
          if (error.code === "EMAIL_NOT_VERIFIED" && emailEnabled) {
            needsVerificationEmail = value.email.trim()
            submitError =
              "Confirm your email before signing in. We sent a fresh link to your inbox."
            return
          }
          submitError = error.message || "Invalid email or password."
          return
        }
        toast.success("Signed in")
        await refreshSession()
        void navigate(destination)
      } catch (err) {
        submitError =
          err instanceof Error
            ? err.message
            : "Authentication failed. Try again."
      }
    },
  }))

  /* -------------------------------- passkeys ------------------------------- */

  onMount(() => {
    passkeyReady = isPasskeySupported()
    if (!passkeyReady || isSignUp) return

    // Conditional UI: a registered passkey appears in the email field's own
    // autofill, so returning readers never touch the button at all.
    void isConditionalMediationSupported().then((supported) => {
      if (!supported) return
      void authClient.signIn
        .passkey({ autoFill: true })
        .then(async ({ error }) => {
          if (error) return
          await refreshSession()
          toast.success("Signed in")
          void navigate(destination)
        })
        .catch(() => {})
    })
  })

  async function handlePasskey() {
    if (passkeyPending) return
    submitError = ""
    passkeyPending = true
    try {
      const { error } = await authClient.signIn.passkey()
      if (error) {
        const code = "code" in error ? error.code : undefined
        if (!isPasskeyCancellation(code)) {
          submitError =
            error.message || "That passkey could not be used. Try another way."
        }
        return
      }
      await refreshSession()
      toast.success("Signed in")
      void navigate(destination)
    } catch (err) {
      submitError =
        err instanceof Error ? err.message : "That passkey could not be used."
    } finally {
      passkeyPending = false
    }
  }

  /* --------------------------------- social -------------------------------- */

  const PROVIDER_LABELS: Record<SocialProvider, string> = {
    google: "Continue with Google",
    twitter: "Continue with X",
    github: "Continue with GitHub",
  }

  const PROVIDER_ICONS: Record<SocialProvider, BrandIconName> = {
    google: "google",
    twitter: "x",
    github: "github",
  }

  async function handleSocial(provider: SocialProvider) {
    if (socialPending) return
    submitError = ""
    socialPending = provider
    try {
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: callbackURL(),
      })
      if (error) {
        submitError = error.message || "Social sign-in failed."
        socialPending = null
      }
    } catch (err) {
      submitError =
        err instanceof Error ? err.message : "Social sign-in failed."
      socialPending = null
    }
  }

  /* ------------------------------ email flows ------------------------------ */

  const emailSchema = z.object({
    email: z.string().trim().email("Enter a valid email address."),
  })

  const otpSchema = z.object({
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
  })

  let linkSent = $state(false)
  let codeStep = $state<"address" | "code">("address")
  let codeEmail = $state("")
  let resendIn = $state(0)
  let otpSending = $state(false)
  let linkSending = $state(false)
  let cooldownTimer: ReturnType<typeof setInterval> | null = null

  onDestroy(() => {
    if (cooldownTimer) clearInterval(cooldownTimer)
  })

  function startCooldown(seconds = 30) {
    resendIn = seconds
    if (cooldownTimer) clearInterval(cooldownTimer)
    cooldownTimer = setInterval(() => {
      resendIn -= 1
      if (resendIn <= 0 && cooldownTimer) {
        clearInterval(cooldownTimer)
        cooldownTimer = null
      }
    }, 1000)
  }

  const codeRequestForm = createForm(() => ({
    defaultValues: { email: "" },
    validators: { onSubmit: emailSchema },
    onSubmit: async ({ value }) => {
      submitError = ""
      const email = value.email.trim()
      otpSending = true
      try {
        const { error } = await authClient.emailOtp.sendVerificationOtp({
          email,
          type: "sign-in",
        })
        if (error) {
          submitError = error.message || "Could not send the code."
          return
        }
        codeEmail = email
        codeStep = "code"
        startCooldown()
        toast.success("Check your inbox", {
          description:
            "If your email is verified on Yozora, a code is on its way.",
        })
      } catch (err) {
        submitError =
          err instanceof Error ? err.message : "Could not send the code."
      } finally {
        otpSending = false
      }
    },
  }))

  const codeVerifyForm = createForm(() => ({
    defaultValues: { otp: "" },
    validators: { onSubmit: otpSchema },
    onSubmit: async ({ value }) => {
      submitError = ""
      try {
        const { error } = await authClient.signIn.emailOtp({
          email: codeEmail,
          otp: value.otp.trim(),
        })
        if (error) {
          submitError =
            error.code === "TOO_MANY_ATTEMPTS"
              ? "Too many attempts. Request a new code."
              : error.message || "That code is not valid."
          return
        }
        await refreshSession()
        toast.success("Signed in")
        void navigate(destination)
      } catch (err) {
        submitError =
          err instanceof Error ? err.message : "Could not verify the code."
      }
    },
  }))

  async function resendCode() {
    if (resendIn > 0 || otpSending) return
    submitError = ""
    otpSending = true
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: codeEmail,
        type: "sign-in",
      })
      if (error) {
        submitError = error.message || "Could not resend the code."
        return
      }
      codeVerifyForm.reset()
      startCooldown()
      toast.success("If that email is verified, a new code is on its way.")
    } catch (err) {
      submitError =
        err instanceof Error ? err.message : "Could not resend the code."
    } finally {
      otpSending = false
    }
  }

  const linkForm = createForm(() => ({
    defaultValues: { email: "" },
    validators: { onSubmit: emailSchema },
    onSubmit: async ({ value }) => {
      submitError = ""
      const email = value.email.trim()
      linkSending = true
      try {
        const { error } = await authClient.signIn.magicLink({
          email,
          callbackURL: callbackURL(),
          newUserCallbackURL: callbackURL(),
          errorCallbackURL: new URL("/sign-in", window.location.origin).href,
        })
        if (error) {
          submitError = error.message || "Could not send the sign-in link."
          return
        }
        linkSent = true
        startCooldown(60)
      } catch (err) {
        submitError =
          err instanceof Error
            ? err.message
            : "Could not send the sign-in link."
      } finally {
        linkSending = false
      }
    },
  }))

  async function resendLink() {
    if (resendIn > 0 || linkSending) return
    const email = linkForm.state.values.email.trim()
    if (!email) return
    submitError = ""
    linkSending = true
    try {
      const { error } = await authClient.signIn.magicLink({
        email,
        callbackURL: callbackURL(),
        newUserCallbackURL: callbackURL(),
        errorCallbackURL: new URL("/sign-in", window.location.origin).href,
      })
      if (error) {
        submitError = error.message || "Could not resend the link."
        return
      }
      startCooldown(60)
      toast.success("Link sent again")
    } catch (err) {
      submitError =
        err instanceof Error ? err.message : "Could not resend the link."
    } finally {
      linkSending = false
    }
  }

  function resetEmailFlow() {
    submitError = ""
    linkSent = false
    codeStep = "address"
    codeEmail = ""
    needsVerificationEmail = ""
    resendIn = 0
    if (cooldownTimer) {
      clearInterval(cooldownTimer)
      cooldownTimer = null
    }
    codeRequestForm.reset()
    codeVerifyForm.reset()
    linkForm.reset()
  }

  async function resendVerification(email: string) {
    if (resendIn > 0 || !email) return
    submitError = ""
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: callbackURL(),
      })
      if (error) {
        submitError =
          error.message || "Could not resend the confirmation email."
        return
      }
      startCooldown()
      toast.success("Confirmation email sent", {
        description: `Open the link we sent to ${email}.`,
      })
    } catch (err) {
      submitError =
        err instanceof Error
          ? err.message
          : "Could not resend the confirmation email."
    }
  }

  // Switching method drops any half-finished email step so the card never
  // shows stale "check your inbox" copy under a different tab.
  function switchMethod(next: Method) {
    if (next === method) return
    resetEmailFlow()
    method = next
  }
</script>

<Card.Root
  class="w-full max-w-md rounded-3xl border-border/60 bg-card/95 shadow-xl backdrop-blur-md"
>
  <Card.Header class="space-y-1.5 text-center">
    <BrandLogo class="mx-auto mb-1 size-9" />
    <p
      class="inline-flex items-center justify-center gap-1.5 font-mono text-xs font-semibold tracking-widest text-primary uppercase"
    >
      <span>Yozora</span>
      <span aria-hidden="true" class="opacity-50">·</span>
      <span
        lang="ja"
        class="font-japanese font-medium tracking-[0.14em] normal-case"
      >
        よぞら
      </span>
    </p>
    <Card.Title class="text-2xl font-bold tracking-tight">
      {isSignUp ? "Create your account" : "Sign in to Yozora"}
    </Card.Title>
    <Card.Description>
      {isSignUp
        ? "Track seasonal shows, log episodes, and share your anime shelf."
        : "Sign in to access your watchlist, collections, and airing feed."}
    </Card.Description>
  </Card.Header>

  <Card.Content class="flex flex-col gap-5">
    {#if !isSignUp && passkeyReady}
      <Button
        type="button"
        variant="outline"
        class="h-11 w-full gap-2.5"
        disabled={passkeyPending}
        onclick={() => void handlePasskey()}
      >
        {#if passkeyPending}
          <HugeiconsIcon
            icon={Loading03Icon}
            size={16}
            class="animate-spin"
            aria-hidden="true"
          />
        {:else}
          <KeyRound size={16} class="shrink-0" aria-hidden="true" />
        {/if}
        Sign in with a passkey
      </Button>
    {/if}

    {#if enabledProviders.length > 0}
      <div class="flex flex-col gap-2">
        {#each enabledProviders as provider (provider)}
          <Button
            type="button"
            variant="outline"
            class="h-11 w-full gap-2.5"
            disabled={socialPending !== null}
            onclick={() => void handleSocial(provider)}
          >
            {#if socialPending === provider}
              <HugeiconsIcon
                icon={Loading03Icon}
                size={16}
                class="animate-spin"
                aria-hidden="true"
              />
            {:else}
              <BrandIcon
                name={PROVIDER_ICONS[provider]}
                class="size-4 shrink-0"
              />
            {/if}
            {PROVIDER_LABELS[provider]}
          </Button>
        {/each}
      </div>
    {/if}

    {#if emailEnabled && (enabledProviders.length > 0 || (!isSignUp && passkeyReady))}
      <div
        class="relative flex items-center gap-3 text-xs text-muted-foreground"
      >
        <Separator class="flex-1" />
        <span class="tracking-wider uppercase">or continue with email</span>
        <Separator class="flex-1" />
      </div>
    {/if}

    <Tabs.Root
      bind:value={() => method, (next) => switchMethod(next as Method)}
      class="gap-4"
    >
      {#if !isSignUp && emailEnabled}
        <Tabs.List class="min-h-12 w-full" aria-label="Sign-in method">
          <Tabs.Trigger value="password" class="min-h-11 text-xs">
            Password
          </Tabs.Trigger>
          {#if emailEnabled}
            <Tabs.Trigger value="code" class="min-h-11 text-xs">
              Email code
            </Tabs.Trigger>
            <Tabs.Trigger value="link" class="min-h-11 text-xs">
              Magic link
            </Tabs.Trigger>
          {/if}
        </Tabs.List>
      {/if}

      <Tabs.Content value="password" class="flex flex-col gap-4">
        {#if isSignUp && signUpSentTo}
          <div
            role="status"
            class="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-6 text-center"
          >
            <MailCheck size={22} class="text-primary" aria-hidden="true" />
            <p class="text-sm font-semibold text-foreground">
              Confirm your email
            </p>
            <p class="text-xs leading-relaxed text-muted-foreground">
              If that address is new, a confirmation link is on its way to
              <span class="font-medium text-foreground">{signUpSentTo}</span>.
              Open it to finish creating your account — it expires in one hour.
            </p>
          </div>

          {#if submitError}
            <div
              role="alert"
              class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
            >
              <AlertCircle
                size={15}
                class="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{submitError}</span>
            </div>
          {/if}

          <Button
            type="button"
            class="h-11 w-full"
            disabled={resendIn > 0}
            onclick={() => void resendVerification(signUpSentTo)}
          >
            {resendIn > 0
              ? `Resend in ${resendIn}s`
              : "Send the confirmation email again"}
          </Button>

          <button
            type="button"
            class="min-h-11 cursor-pointer text-center text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            onclick={() => {
              signUpSentTo = ""
              submitError = ""
              passwordForm.reset()
            }}
          >
            Use a different email
          </button>
        {:else}
          <form
            novalidate
            class="flex flex-col gap-4"
            onsubmit={(event) => {
              event.preventDefault()
              void passwordForm.handleSubmit()
            }}
          >
            <Field.Group>
              {#if isSignUp}
                <Form.Field of={passwordForm} name="name">
                  {#snippet children(field)}
                    <Form.Control>
                      {#snippet children({ props })}
                        <Form.Label>Display name</Form.Label>
                        <Input
                          {...props}
                          type="text"
                          autocomplete="name"
                          placeholder="Kaguya"
                          class="h-11"
                          bind:value={
                            () => field.state.value, field.handleChange
                          }
                        />
                      {/snippet}
                    </Form.Control>
                    <Form.FieldErrors />
                  {/snippet}
                </Form.Field>
              {/if}

              <Form.Field of={passwordForm} name="email">
                {#snippet children(field)}
                  <Form.Control>
                    {#snippet children({ props })}
                      <Form.Label>Email</Form.Label>
                      <Input
                        {...props}
                        type="email"
                        autocomplete={isSignUp ? "email" : "email webauthn"}
                        placeholder="you@example.com"
                        class="h-11"
                        bind:value={() => field.state.value, field.handleChange}
                      />
                    {/snippet}
                  </Form.Control>
                  <Form.FieldErrors />
                {/snippet}
              </Form.Field>

              <Form.Field of={passwordForm} name="password">
                {#snippet children(field)}
                  <Form.Control>
                    {#snippet children({ props })}
                      <div class="flex items-center justify-between gap-2">
                        <Form.Label>Password</Form.Label>
                        {#if !isSignUp && emailEnabled}
                          <a
                            href={destination !== "/"
                              ? `/forgot-password?redirect=${encodeURIComponent(destination)}`
                              : "/forgot-password"}
                            class="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-4 hover:underline"
                          >
                            Forgot password?
                          </a>
                        {/if}
                      </div>
                      <div class="relative">
                        <Input
                          {...props}
                          type={showPassword ? "text" : "password"}
                          autocomplete={isSignUp
                            ? "new-password"
                            : "current-password"}
                          placeholder={isSignUp
                            ? "At least 8 characters"
                            : "••••••••"}
                          class="h-11 pr-12"
                          bind:value={
                            () => field.state.value, field.handleChange
                          }
                        />
                        <button
                          type="button"
                          onclick={() => (showPassword = !showPassword)}
                          aria-label={showPassword
                            ? "Hide password"
                            : "Show password"}
                          aria-pressed={showPassword}
                          class="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {#if showPassword}
                            <EyeOff size={15} aria-hidden="true" />
                          {:else}
                            <Eye size={15} aria-hidden="true" />
                          {/if}
                        </button>
                      </div>
                    {/snippet}
                  </Form.Control>
                  <Form.FieldErrors />
                {/snippet}
              </Form.Field>
            </Field.Group>

            {#if submitError}
              <div
                role="alert"
                class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
              >
                <AlertCircle
                  size={15}
                  class="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            {/if}

            {#if needsVerificationEmail}
              <Button
                type="button"
                variant="outline"
                class="h-11 w-full"
                disabled={resendIn > 0}
                onclick={() => void resendVerification(needsVerificationEmail)}
              >
                {resendIn > 0
                  ? `Resend in ${resendIn}s`
                  : "Resend confirmation email"}
              </Button>
            {/if}

            <passwordForm.Subscribe
              selector={(state) => ({ isSubmitting: state.isSubmitting })}
            >
              {#snippet children(state)}
                <Button
                  type="submit"
                  class="h-11 w-full"
                  disabled={state.isSubmitting}
                >
                  {#if state.isSubmitting}
                    <HugeiconsIcon
                      icon={Loading03Icon}
                      size={16}
                      class="animate-spin"
                      aria-hidden="true"
                    />
                  {/if}
                  {isSignUp ? "Create account" : "Sign in"}
                </Button>
              {/snippet}
            </passwordForm.Subscribe>
          </form>
        {/if}
      </Tabs.Content>

      {#if !isSignUp && emailEnabled}
        <Tabs.Content value="code" class="flex flex-col gap-4">
          {#if codeStep === "address"}
            <form
              novalidate
              class="flex flex-col gap-4"
              onsubmit={(event) => {
                event.preventDefault()
                void codeRequestForm.handleSubmit()
              }}
            >
              <Form.Field of={codeRequestForm} name="email">
                {#snippet children(field)}
                  <Form.Control>
                    {#snippet children({ props })}
                      <Form.Label>Email</Form.Label>
                      <Input
                        {...props}
                        type="email"
                        autocomplete={isSignUp ? "email" : "email webauthn"}
                        placeholder="you@example.com"
                        class="h-11"
                        bind:value={() => field.state.value, field.handleChange}
                      />
                    {/snippet}
                  </Form.Control>
                  <Field.Description>
                    Use the verified email on your Yozora account.
                  </Field.Description>
                  <Form.FieldErrors />
                {/snippet}
              </Form.Field>

              {#if submitError}
                <div
                  role="alert"
                  class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
                >
                  <AlertCircle
                    size={15}
                    class="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              {/if}

              <Button type="submit" class="h-11 w-full" disabled={otpSending}>
                {#if otpSending}
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={16}
                    class="animate-spin"
                    aria-hidden="true"
                  />
                {/if}
                Email me a code
              </Button>
            </form>
          {:else}
            <form
              novalidate
              class="flex flex-col gap-4"
              onsubmit={(event) => {
                event.preventDefault()
                void codeVerifyForm.handleSubmit()
              }}
            >
              <div
                class="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
              >
                <MailCheck
                  size={15}
                  class="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span class="min-w-0">
                  If this email is verified, a code is on its way to <span
                    class="font-semibold text-foreground"
                  >
                    {codeEmail}
                  </span>. The code expires in 5 minutes.
                </span>
              </div>

              <Form.Field of={codeVerifyForm} name="otp">
                {#snippet children(field)}
                  <Form.Control>
                    {#snippet children({ props })}
                      <Form.Label>6-digit code</Form.Label>
                      <Input
                        {...props}
                        id="sign-in-otp"
                        name="otp"
                        type="text"
                        inputmode="numeric"
                        autocomplete="one-time-code"
                        maxlength={6}
                        placeholder="000000"
                        class="h-12 text-center font-mono text-lg tracking-[0.35em]"
                        bind:value={() => field.state.value, field.handleChange}
                      />
                    {/snippet}
                  </Form.Control>
                  <Form.FieldErrors />
                {/snippet}
              </Form.Field>

              {#if submitError}
                <div
                  role="alert"
                  class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
                >
                  <AlertCircle
                    size={15}
                    class="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              {/if}

              <codeVerifyForm.Subscribe
                selector={(state) => ({ isSubmitting: state.isSubmitting })}
              >
                {#snippet children(state)}
                  <Button
                    type="submit"
                    class="h-11 w-full"
                    disabled={state.isSubmitting}
                  >
                    {#if state.isSubmitting}
                      <HugeiconsIcon
                        icon={Loading03Icon}
                        size={16}
                        class="animate-spin"
                        aria-hidden="true"
                      />
                    {/if}
                    Verify and sign in
                  </Button>
                {/snippet}
              </codeVerifyForm.Subscribe>

              <div class="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  class="min-h-11 cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground"
                  onclick={() => {
                    codeStep = "address"
                    submitError = ""
                    codeVerifyForm.reset()
                  }}
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  class="min-h-11 cursor-pointer font-medium text-primary underline-offset-4 hover:underline disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
                  disabled={resendIn > 0 || otpSending}
                  onclick={() => void resendCode()}
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                </button>
              </div>
            </form>
          {/if}
        </Tabs.Content>

        <Tabs.Content value="link" class="flex flex-col gap-4">
          {#if linkSent}
            <div
              role="status"
              class="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-6 text-center"
            >
              <MailCheck size={22} class="text-primary" aria-hidden="true" />
              <p class="text-sm font-semibold text-foreground">
                Check your inbox
              </p>
              <p class="text-xs leading-relaxed text-muted-foreground">
                If this email is verified, a sign-in link is on its way to
                <span class="font-medium text-foreground">
                  {linkForm.state.values.email.trim()}
                </span>. It works once and expires in 10 minutes.
              </p>
            </div>

            {#if submitError}
              <div
                role="alert"
                class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
              >
                <AlertCircle
                  size={15}
                  class="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            {/if}

            <div class="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                class="min-h-11 cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground"
                onclick={() => {
                  linkSent = false
                  submitError = ""
                  linkForm.reset()
                }}
              >
                Use a different email
              </button>
              <button
                type="button"
                class="min-h-11 cursor-pointer font-medium text-primary underline-offset-4 hover:underline disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
                disabled={resendIn > 0 || linkSending}
                onclick={() => void resendLink()}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Send again"}
              </button>
            </div>
          {:else}
            <form
              novalidate
              class="flex flex-col gap-4"
              onsubmit={(event) => {
                event.preventDefault()
                void linkForm.handleSubmit()
              }}
            >
              <Form.Field of={linkForm} name="email">
                {#snippet children(field)}
                  <Form.Control>
                    {#snippet children({ props })}
                      <Form.Label>Email</Form.Label>
                      <Input
                        {...props}
                        type="email"
                        autocomplete={isSignUp ? "email" : "email webauthn"}
                        placeholder="you@example.com"
                        class="h-11"
                        bind:value={() => field.state.value, field.handleChange}
                      />
                    {/snippet}
                  </Form.Control>
                  <Field.Description>
                    We email a one-time link that signs you in.
                  </Field.Description>
                  <Form.FieldErrors />
                {/snippet}
              </Form.Field>

              {#if submitError}
                <div
                  role="alert"
                  class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
                >
                  <AlertCircle
                    size={15}
                    class="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              {/if}

              <linkForm.Subscribe
                selector={(state) => ({ isSubmitting: state.isSubmitting })}
              >
                {#snippet children(state)}
                  <Button
                    type="submit"
                    class="h-11 w-full"
                    disabled={state.isSubmitting || linkSending}
                  >
                    {#if state.isSubmitting || linkSending}
                      <HugeiconsIcon
                        icon={Loading03Icon}
                        size={16}
                        class="animate-spin"
                        aria-hidden="true"
                      />
                    {/if}
                    Email me a sign-in link
                  </Button>
                {/snippet}
              </linkForm.Subscribe>
            </form>
          {/if}
        </Tabs.Content>
      {/if}
    </Tabs.Root>

    {#if !isSignUp && !emailEnabled}
      <p class="text-center text-xs leading-relaxed text-muted-foreground">
        Email codes and magic links are not configured on this deployment yet.
      </p>
    {/if}
  </Card.Content>

  <Card.Footer
    class="justify-center border-t border-border/50 pt-4 text-sm text-muted-foreground"
  >
    {#if isSignUp}
      Already have an account?
      <a
        href={destination !== "/"
          ? `/sign-in?redirect=${encodeURIComponent(destination)}`
          : "/sign-in"}
        class="ml-1.5 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
      >
        Sign in
      </a>
    {:else}
      New to Yozora?
      <a
        href={destination !== "/"
          ? `/sign-up?redirect=${encodeURIComponent(destination)}`
          : "/sign-up"}
        class="ml-1.5 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
      >
        Create an account
      </a>
    {/if}
  </Card.Footer>
</Card.Root>
