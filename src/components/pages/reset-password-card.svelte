<script lang="ts">
  import { createForm } from "@tanstack/svelte-form"
  import { AlertCircle, Eye, EyeOff } from "@lucide/svelte"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Loading03Icon } from "@hugeicons/core-free-icons"
  import { navigate } from "astro:transitions/client"
  import { toast } from "svelte-sonner"
  import { z } from "zod"
  import BrandLogo from "@/components/layout/brand-logo.svelte"
  import { authClient } from "@/lib/auth-client"
  import { Button } from "@/lib/components/ui/button"
  import * as Card from "@/lib/components/ui/card"
  import * as Field from "@/lib/components/ui/field"
  import * as Form from "@/lib/components/ui/form"
  import { Input } from "@/lib/components/ui/input"

  let {
    token = "",
    emailEnabled = true,
  }: { token?: string; emailEnabled?: boolean } = $props()

  let submitError = $state("")
  let showPassword = $state(false)

  const schema = z
    .object({
      password: z.string().min(8, "Password must be at least 8 characters."),
      confirm: z.string(),
    })
    .refine((value) => value.password === value.confirm, {
      message: "Passwords do not match.",
      path: ["confirm"],
    })

  const form = createForm(() => ({
    defaultValues: { password: "", confirm: "" },
    validators: { onSubmit: schema },
    onSubmit: async ({ value }) => {
      submitError = ""
      try {
        const { error } = await authClient.resetPassword({
          newPassword: value.password,
          token,
        })
        if (error) {
          submitError =
            error.code === "INVALID_TOKEN"
              ? "This reset link is no longer valid. Request a new one."
              : error.message || "Could not update your password."
          return
        }
        toast.success("Password updated", {
          description: "Sign in with your new password.",
        })
        void navigate("/sign-in")
      } catch (err) {
        submitError =
          err instanceof Error ? err.message : "Could not update your password."
      }
    },
  }))
</script>

<Card.Root
  class="w-full max-w-md rounded-3xl border-border/60 bg-card/95 shadow-xl backdrop-blur-md"
>
  <Card.Header class="space-y-1.5 text-center">
    <BrandLogo class="mx-auto mb-1 size-9" />
    <Card.Title class="text-2xl font-bold tracking-tight">
      Choose a new password
    </Card.Title>
    <Card.Description>
      Pick something you have not used before. Your other devices stay signed
      in.
    </Card.Description>
  </Card.Header>

  <Card.Content class="flex flex-col gap-4">
    {#if !emailEnabled}
      <div
        class="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground"
      >
        Email is not configured on this deployment, so password resets are
        unavailable. Contact the maintainer if you are locked out.
      </div>
    {:else if !token}
      <div
        role="alert"
        class="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-destructive"
      >
        <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          This page needs a reset link. Request one and open it from your inbox.
        </span>
      </div>
      <Button href="/forgot-password" class="h-10 w-full">
        Request a new reset link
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
        <Field.Group>
          <Form.Field of={form} name="password">
            {#snippet children(field)}
              <Form.Control>
                {#snippet children({ props })}
                  <Form.Label>New password</Form.Label>
                  <div class="relative">
                    <Input
                      {...props}
                      id="new-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autocomplete="new-password"
                      placeholder="At least 8 characters"
                      class="h-10 pr-10"
                      bind:value={() => field.state.value, field.handleChange}
                    />
                    <button
                      type="button"
                      onclick={() => (showPassword = !showPassword)}
                      aria-label={showPassword
                        ? "Hide password"
                        : "Show password"}
                      aria-pressed={showPassword}
                      class="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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

          <Form.Field of={form} name="confirm">
            {#snippet children(field)}
              <Form.Control>
                {#snippet children({ props })}
                  <Form.Label>Confirm password</Form.Label>
                  <Input
                    {...props}
                    id="confirm-password"
                    name="confirm"
                    type={showPassword ? "text" : "password"}
                    autocomplete="new-password"
                    placeholder="Type it again"
                    class="h-10"
                    bind:value={() => field.state.value, field.handleChange}
                  />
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
              Save new password
            </Button>
          {/snippet}
        </form.Subscribe>
      </form>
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
