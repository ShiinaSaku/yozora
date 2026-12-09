<script lang="ts">
  import { onMount } from "svelte"
  import { toast } from "svelte-sonner"
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import {
    FingerPrintIcon,
    Loading03Icon,
    PlusSignIcon,
  } from "@hugeicons/core-free-icons"
  import { authClient } from "@/lib/auth-client"
  import { Button } from "@/lib/components/ui/button"
  import * as Card from "@/lib/components/ui/card"
  import * as Dialog from "@/lib/components/ui/dialog"
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"
  import { isPasskeySupported } from "@/lib/passkeys"
  import type { AccountOverview } from "@/lib/server/account"
  import { formatJoinDate } from "@/lib/utils/display"
  import { describeRegistrationFailure } from "./passkey-feedback"

  type Passkey = AccountOverview["passkeys"][number]
  let {
    passkeys,
    loading,
    loadError,
    reload,
  }: {
    passkeys: Passkey[]
    loading: boolean
    loadError: string
    reload: () => Promise<void>
  } = $props()
  const id = $props.id()

  let supported = $state<boolean | null>(null)
  let name = $state("")
  let adding = $state(false)
  let feedback = $state<{ kind: "status" | "error"; message: string } | null>(
    null
  )
  let pendingRemoval = $state<Passkey | null>(null)
  let removing = $state(false)
  let removeError = $state("")
  let heading: HTMLHeadingElement
  let removeTrigger: HTMLButtonElement | null = null

  onMount(() => {
    supported =
      window.isSecureContext &&
      isPasskeySupported() &&
      typeof navigator.credentials?.create === "function"
  })

  async function addPasskey() {
    if (supported !== true || loading || loadError || adding || removing) return
    adding = true
    feedback = null
    try {
      // Better Auth calls the native browser registration flow. Don't restrict
      // the ceremony to platform authenticators: security keys can work too.
      const { data, error } = await authClient.passkey.addPasskey({
        name: name.trim() || undefined,
      })
      if (error || !data) {
        feedback = describeRegistrationFailure(
          error && "code" in error
            ? { code: error.code, status: error.status }
            : (error ?? {})
        )
        return
      }
      name = ""
      toast.success("Passkey added")
      await reload()
    } catch (error) {
      feedback = describeRegistrationFailure(
        error instanceof Error ? error : {}
      )
    } finally {
      adding = false
    }
  }

  function confirmRemoval(passkey: Passkey, trigger: HTMLButtonElement) {
    feedback = null
    removeError = ""
    removeTrigger = trigger
    pendingRemoval = passkey
  }

  async function removePasskey() {
    if (!pendingRemoval || adding || removing) return
    removing = true
    removeError = ""
    try {
      const { data, error } = await authClient.passkey.deletePasskey({
        id: pendingRemoval.id,
      })
      if (error || !data) {
        removeError =
          error?.status === 401
            ? "Sign in again before removing this passkey."
            : "Could not remove this passkey. Please try again."
        return
      }
      pendingRemoval = null
      removeTrigger = null
      toast.success("Passkey removed")
      await reload()
    } catch {
      removeError =
        "Could not remove this passkey. Check your connection and try again."
    } finally {
      removing = false
    }
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>
      <h3 bind:this={heading} tabindex="-1" class="flex items-center gap-2">
        <HugeiconsIcon
          icon={FingerPrintIcon}
          size={17}
          strokeWidth={2}
          aria-hidden="true"
        />
        Passkeys
      </h3>
    </Card.Title>
    <Card.Description>
      Sign in with your device’s screen lock, a password manager, or a security
      key.
    </Card.Description>
  </Card.Header>
  <Card.Content class="flex flex-col gap-4">
    {#if loading}
      <p
        class="flex items-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <HugeiconsIcon
          icon={Loading03Icon}
          size={16}
          strokeWidth={2}
          class="animate-spin"
          aria-hidden="true"
        />
        Loading passkeys…
      </p>
    {:else if loadError}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm text-destructive" role="alert">
          Could not load your passkeys.
        </p>
        <Button
          type="button"
          variant="outline"
          class="min-h-11"
          onclick={() => void reload()}
        >
          Try again
        </Button>
      </div>
    {:else if passkeys.length === 0}
      <p class="text-sm text-muted-foreground">No passkeys added yet.</p>
    {:else}
      <ul class="divide-y divide-border/60">
        {#each passkeys as passkey (passkey.id)}
          {@const date = passkey.createdAt
            ? formatJoinDate(new Date(passkey.createdAt))
            : null}
          <li class="flex items-center justify-between gap-3 py-2 first:pt-0">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium wrap-anywhere">{passkey.label}</p>
              {#if date || passkey.synced || passkey.deviceType === "singleDevice"}
                <p class="text-xs text-muted-foreground">
                  {[
                    date && `Added ${date}`,
                    passkey.synced
                      ? "Backed up"
                      : passkey.deviceType === "singleDevice"
                        ? "Single device"
                        : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              {/if}
            </div>
            <Button
              type="button"
              variant="outline"
              class="min-h-11"
              aria-label={`Remove ${passkey.label}`}
              disabled={adding || removing}
              onclick={(event) =>
                confirmRemoval(
                  passkey,
                  event.currentTarget as HTMLButtonElement
                )}
            >
              Remove
            </Button>
          </li>
        {/each}
      </ul>
    {/if}

    {#if supported === false}
      <p class="text-sm text-muted-foreground" role="status">
        This browser can’t create passkeys here. Use a supported browser over a
        secure connection.
      </p>
    {:else if supported && !loading && !loadError}
      <form
        class="flex flex-col items-start gap-3 sm:flex-row sm:items-end"
        onsubmit={(event) => {
          event.preventDefault()
          void addPasskey()
        }}
      >
        <Field class="max-w-sm min-w-0 flex-1">
          <FieldLabel for={`${id}-name`}>Passkey name (optional)</FieldLabel>
          <Input
            id={`${id}-name`}
            name={`${id}-name`}
            bind:value={name}
            maxlength={64}
            autocomplete="off"
            placeholder="e.g. My laptop"
            disabled={adding || removing}
            class="min-h-11"
          />
        </Field>
        <Button
          type="submit"
          variant="outline"
          class="min-h-11"
          disabled={adding || removing}
        >
          <HugeiconsIcon
            icon={adding ? Loading03Icon : PlusSignIcon}
            class={adding ? "animate-spin" : undefined}
            data-icon="inline-start"
            aria-hidden="true"
          />
          {adding ? "Adding passkey…" : "Add passkey"}
        </Button>
      </form>
    {/if}
    {#if adding && !feedback}
      <p class="text-sm text-muted-foreground" role="status">
        Follow the prompt from your browser or device.
      </p>
    {/if}
    {#if feedback?.kind === "error"}
      <p class="text-sm text-destructive" role="alert">{feedback.message}</p>
    {:else if feedback}
      <p class="text-sm text-muted-foreground" role="status">
        {feedback.message}
      </p>
    {/if}
  </Card.Content>
</Card.Root>

<Dialog.Root
  open={pendingRemoval !== null}
  onOpenChange={(open) => {
    if (!open && !removing) pendingRemoval = null
  }}
>
  <Dialog.Content
    showCloseButton={false}
    escapeKeydownBehavior={removing ? "ignore" : "close"}
    interactOutsideBehavior={removing ? "ignore" : "close"}
    onCloseAutoFocus={(event) => {
      event.preventDefault()
      if (removeTrigger?.isConnected) removeTrigger.focus()
      else heading?.focus()
      removeTrigger = null
    }}
  >
    <Dialog.Header>
      <Dialog.Title>Remove this passkey?</Dialog.Title>
      <Dialog.Description class="wrap-anywhere">
        {pendingRemoval?.label || "This passkey"} won’t work to sign in to Yozora
        anymore. You may also need to remove it from the device or password manager
        where it was saved.
      </Dialog.Description>
    </Dialog.Header>
    {#if removeError}
      <p class="text-sm text-destructive" role="alert">{removeError}</p>
    {/if}
    <Dialog.Footer class="gap-2">
      <Button
        type="button"
        variant="outline"
        class="min-h-11"
        disabled={removing}
        onclick={() => (pendingRemoval = null)}
      >
        Cancel
      </Button>
      <Button
        type="button"
        variant="destructive"
        class="min-h-11"
        disabled={removing}
        onclick={() => void removePasskey()}
      >
        {#if removing}
          <HugeiconsIcon
            icon={Loading03Icon}
            class="animate-spin"
            data-icon="inline-start"
            aria-hidden="true"
          />
        {/if}
        {removing ? "Removing…" : "Remove passkey"}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
