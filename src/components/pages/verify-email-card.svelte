<script lang="ts">
  import { createForm } from "@tanstack/svelte-form"
  import { onDestroy } from "svelte"
  import { AlertCircle, BadgeCheck, MailCheck } from "@lucide/svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { z } from "zod"
  import BrandLogo from "@/components/layout/brand-logo.svelte"
  import { authClient, userStore } from "@/lib/auth-client"
  import { Button } from "@/lib/components/ui/button"
  import * as Card from "@/lib/components/ui/card"
  import * as Field from "@/lib/components/ui/field"
  import * as Form from "@/lib/components/ui/form"
  import { Input } from "@/lib/components/ui/input"

  let {
    error = "",
    emailEnabled = true,
  }: { error?: string; emailEnabled?: boolean } = $props()

  const user = $derived($userStore)
  const verified = $derived(Boolean(user?.emailVerified))

  let sentTo = $state("")
  let submitError = $state("")
  let resendIn = $state(0)
  let cooldownTimer: ReturnType<typeof setInterval> | null = null

  onDestroy(() => {
    if (cooldownTimer) clearInterval(cooldownTimer)
  })

  function startCooldown(seconds = 60) {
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

  async function sendVerification(email: string): Promise<boolean> {
    submitError = ""
    try {
      const { error: sendError } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/verify-email",
      })
      if (sendError) {
        submitError =
          sendError.message || "Could not send the confirmation email."
        return false
      }
      sentTo = email
      startCooldown()
      return true
    } catch (err) {
      submitError =
        err instanceof Error
          ? err.message
          : "Could not send the confirmation email."
      return false
    }
  }

  const form = createForm(() => ({
    defaultValues: { email: "" },
    validators: {
      onSubmit: z.object({
        email: z.string().trim().email("Enter a valid email address."),
      }),
    },
    onSubmit: async ({ value }) => {
      await sendVerification(value.email.trim())
    },
  }))
</script>

<Card.Root
  class="w-full max-w-md rounded-3xl border-border/60 bg-card/95 shadow-xl backdrop-blur-md"
>
  <Card.Header class="space-y-1.5 text-center">
    <BrandLogo class="mx-auto mb-1 size-9" />
    <Card.Title class="text-2xl font-bold tracking-tight">
      {#if verified}
        Email confirmed
      {:else if error}
        Link expired
      {:else}
        Confirm your email
      {/if}
    </Card.Title>
    <Card.Description>
      {#if verified}
        Your email is confirmed. Password recovery is now enabled for this
        account.
      {:else if error}
        That confirmation link is invalid or has expired. Send a fresh one
        below.
      {:else}
        Confirming proves the address belongs to you and unlocks password
        recovery.
      {/if}
    </Card.Description>
  </Card.Header>

  <Card.Content class="flex flex-col gap-4">
    {#if verified}
      <div
        role="status"
        class="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-6 text-center"
      >
        <BadgeCheck size={24} class="text-primary" aria-hidden="true" />
        <p class="text-sm font-semibold text-foreground">
          {user?.email ?? "Your address"} is confirmed
        </p>
      </div>
      <Button href="/library" class="h-10 w-full">Go to your library</Button>
    {:else if !emailEnabled}
      <div
        class="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
      >
        Email is not configured on this deployment, so confirmation emails
        cannot be sent right now.
      </div>
    {:else}
      {#if error}
        <div
          role="alert"
          class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
        >
          <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>We could not confirm that link. Request a new one below.</span>
        </div>
      {/if}

      {#if user?.email}
        <div
          class="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          <MailCheck size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span class="min-w-0">
            Signed in as
            <span class="font-semibold text-foreground">{user.email}</span>.
          </span>
        </div>
      {/if}

      {#if sentTo}
        <div
          role="status"
          class="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          Confirmation email sent to
          <span class="font-semibold text-foreground">{sentTo}</span>. Open it
          to finish confirming.
        </div>
      {/if}

      {#if submitError}
        <div
          role="alert"
          class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
        >
          <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      {/if}

      {#if user?.email}
        <Button
          type="button"
          class="h-10 w-full"
          disabled={resendIn > 0}
          onclick={() => void sendVerification(user?.email ?? "")}
        >
          {resendIn > 0
            ? `Resend in ${resendIn}s`
            : "Send the confirmation email again"}
        </Button>
      {:else}
        <form
          novalidate
          class="flex flex-col gap-4"
          onsubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <Form.Field of={form} name="email">
            {#snippet children(field)}
              <Form.Control>
                {#snippet children({ props })}
                  <Form.Label>Email</Form.Label>
                  <Input
                    {...props}
                    id="verify-email"
                    name="email"
                    type="email"
                    autocomplete="email"
                    placeholder="you@example.com"
                    class="h-10"
                    bind:value={() => field.state.value, field.handleChange}
                  />
                {/snippet}
              </Form.Control>
              <Field.Description>
                We send a link that confirms this address.
              </Field.Description>
              <Form.FieldErrors />
            {/snippet}
          </Form.Field>

          <form.Subscribe
            selector={(state) => ({ isSubmitting: state.isSubmitting })}
          >
            {#snippet children(state)}
              <Button
                type="submit"
                class="h-10 w-full"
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
                Send confirmation email
              </Button>
            {/snippet}
          </form.Subscribe>
        </form>
      {/if}
    {/if}
  </Card.Content>

  <Card.Footer
    class="justify-center border-t border-border/50 pt-4 text-sm text-muted-foreground"
  >
    <a
      href="/sign-in"
      class="font-semibold text-primary underline-offset-4 hover:underline"
    >
      Back to sign in
    </a>
  </Card.Footer>
</Card.Root>
