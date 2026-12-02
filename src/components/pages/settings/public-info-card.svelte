<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
  } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import type { ProfileState } from "./types"

  let {
    form,
    fieldErrors,
  }: {
    form: ProfileState
    fieldErrors: Record<string, string>
  } = $props()

  /**
   * Handles are part of a public URL, so the input is normalised as the user
   * types rather than rejected on save.
   */
  function onHandleInput(event: Event & { currentTarget: HTMLInputElement }) {
    const clean = event.currentTarget.value
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
    event.currentTarget.value = clean
    form.handle = clean
  }
</script>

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
              oninput={onHandleInput}
              placeholder="e.g. saksham"
              maxlength={30}
              class="pl-7"
            />
          </div>
          <p class="text-xs text-muted-foreground">
            Letters, numbers, dashes and underscores only. Changing this breaks
            existing links to your profile.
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
