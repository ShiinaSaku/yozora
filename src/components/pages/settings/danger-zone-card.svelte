<script lang="ts">
  import { HugeiconsIcon } from "@hugeicons/svelte"
  import { Delete02Icon, Loading03Icon } from "@hugeicons/core-free-icons"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import { Button } from "@/lib/components/ui/button"
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } from "@/lib/components/ui/dialog"
  import { Field, FieldLabel } from "@/lib/components/ui/field"
  import { Input } from "@/lib/components/ui/input"

  let {
    confirmOpen = $bindable(false),
    confirmText = $bindable(""),
    isDeleting,
    canDelete,
    onDelete,
  }: {
    confirmOpen: boolean
    confirmText: string
    isDeleting: boolean
    canDelete: boolean
    onDelete: () => void
  } = $props()
</script>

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
      Permanently delete your Yozora account: the sign-in identity, every
      library entry, episode progress, collection, and your public profile. Your
      handle is released for reuse. This cannot be undone.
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
        onclick={() => onDelete()}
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
