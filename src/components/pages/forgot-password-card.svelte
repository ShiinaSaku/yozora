<script lang="ts">
  import { createForm } from "@tanstack/svelte-form"
  import { onDestroy } from "svelte"
  import { AlertCircle, MailCheck } from "@lucide/svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { z } from "zod"
  import BrandLogo from "@/components/layout/brand-logo.svelte"
  import { authClient } from "@/lib/auth-client"
  import { Button } from "@/lib/components/ui/button"
  import * as Card from "@/lib/components/ui/card"
  import * as Field from "@/lib/components/ui/field"
  import * as Form from "@/lib/components/ui/form"
  import { Input } from "@/lib/components/ui/input"

  let {
    signInHref = "/sign-in",
    emailEnabled = true,
  }: { signInHref?: string; emailEnabled?: boolean } = $props()

  let submitted = $state(false)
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

  async function requestReset(email: string): Promise<boolean> {
    submitError = ""
    try {
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      })
      if (error) {
        submitError = error.message || "Could not send the reset email."
        return false
      }
      return true
    } catch (err) {
      submitError =
        err instanceof Error ? err.message : "Could not send the reset email."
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
      const email = value.email.trim()
      const ok = await requestReset(email)
      if (!ok) return
      sentTo = email
      submitted = true
      startCooldown()
    },
  }))

  async function resend() {
    if (resendIn > 0) return
    const ok = await requestReset(sentTo)
    if (ok) startCooldown()
  }
</script>

<Card.Root
  class="w-full max-w-md rounded-3xl border-border/60 bg-card/95 shadow-xl backdrop-blur-md"
>
  <Card.Header class="space-y-1.5 text-center">
    <BrandLogo class="mx-auto mb-1 size-9" />
    <Card.Title class="text-2xl font-bold tracking-tight">
      {submitted ? "Check your inbox" : "Reset your password"}
    </Card.Title>
    <Card.Description>
      {#if submitted}
        If an account exists for that address, a reset link is on its way.
      {:else}
        We email you a link to choose a new password. The link works once and
        expires in one hour.
      {/if}
    </Card.Description>
  </Card.Header>

  <Card.Content class="flex flex-col gap-4">
    {#if submitted}
      <div
        role="status"
        class="flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-muted/40 px-4 py-6 text-center"
      >
        <MailCheck size={22} class="text-primary" aria-hidden="true" />
        <p class="text-sm font-semibold text-foreground">Link sent</p>
        <p class="text-xs leading-relaxed text-muted-foreground">
          We sent the reset link to
          <span class="font-medium text-foreground">{sentTo}</span>. Check your
          spam folder if it does not arrive within a minute.
        </p>
      </div>

      {#if submitError}
        <div
          role="alert"
          class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
        >
          <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      {/if}

      <Button
        type="button"
        variant="outline"
        class="h-10 w-full"
        disabled={resendIn > 0}
        onclick={() => void resend()}
      >
        {resendIn > 0 ? `Resend in ${resendIn}s` : "Send the link again"}
      </Button>
    {:else}
      {#if !emailEnabled}
        <div
          class="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          Email is not configured on this deployment, so reset links cannot be
          sent right now. Contact the maintainer if you are locked out.
        </div>
      {/if}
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
                  id="reset-email"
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
              Use the address on your Yozora account.
            </Field.Description>
            <Form.FieldErrors />
          {/snippet}
        </Form.Field>

        {#if submitError}
          <div
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
          >
            <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        {/if}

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
              Email me a reset link
            </Button>
          {/snippet}
        </form.Subscribe>
      </form>
    {/if}
  </Card.Content>

  <Card.Footer
    class="justify-center border-t border-border/50 pt-4 text-sm text-muted-foreground"
  >
    Remembered it?
    <a
      href={signInHref}
      class="ml-1.5 font-semibold text-primary underline-offset-4 hover:underline"
    >
      Sign in
    </a>
  </Card.Footer>
</Card.Root>
