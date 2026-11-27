import {
  $authStore,
  $clerkStore,
  $isLoadedStore,
  $userStore,
} from "@clerk/astro/client"
import type {
  Clerk,
  UserButtonProps,
  UserProfileProps,
} from "@clerk/shared/types"

/**
 * Client-side Clerk stores. `@clerk/astro` prepopulates them during SSR, so
 * Svelte islands can subscribe with `$authStore` / `$userStore` directly.
 *
 * The stores are re-exported without their `$` prefix because Svelte reserves
 * that prefix for its own auto-subscriptions; importing the raw names into a
 * `.svelte` file is a compile error.
 */
export {
  $authStore as authStore,
  $isLoadedStore as isLoadedStore,
  $userStore as userStore,
}

/** The Clerk browser instance, or `null` until clerk-js has loaded. */
function getClerk(): Clerk | null {
  return $clerkStore.get()
}

export function openSignIn(): void {
  getClerk()?.openSignIn({})
}

export function openSignUp(): void {
  getClerk()?.openSignUp({})
}

export function signOut(): Promise<void> | undefined {
  return getClerk()?.signOut()
}

/**
 * Svelte action that mounts Clerk's `<UserButton>` into a container once
 * clerk-js is available, and unmounts it on destroy.
 */
export function userButton(node: HTMLDivElement, props: UserButtonProps = {}) {
  let unmount: (() => void) | undefined

  const unsubscribe = $clerkStore.subscribe((clerk) => {
    unmount?.()
    unmount = undefined
    if (!clerk) return
    clerk.mountUserButton(node, props)
    unmount = () => clerk.unmountUserButton(node)
  })

  return {
    destroy() {
      unsubscribe()
      unmount?.()
    },
  }
}

/**
 * Svelte action that mounts Clerk's `<UserProfile>` component into a container
 * once clerk-js is available, and unmounts it on destroy. Svelte has no official
 * Clerk components, so the hosted component is mounted imperatively.
 */
export function userProfile(
  node: HTMLDivElement,
  props: UserProfileProps = {}
) {
  let unmount: (() => void) | undefined

  const unsubscribe = $clerkStore.subscribe((clerk) => {
    unmount?.()
    unmount = undefined
    if (!clerk) return
    clerk.mountUserProfile(node, props)
    unmount = () => clerk.unmountUserProfile(node)
  })

  return {
    destroy() {
      unsubscribe()
      unmount?.()
    },
  }
}
