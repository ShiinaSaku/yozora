import {
  $authStore,
  $clerkStore,
  $isLoadedStore,
  $userStore,
} from "@clerk/astro/client"
import type { Clerk } from "@clerk/shared/types"
import { navigate } from "astro:transitions/client"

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
  const clerk = getClerk()
  if (clerk) {
    clerk.openSignIn({})
    return
  }
  if (typeof window !== "undefined") {
    void navigate("/sign-in")
  }
}

export function openSignUp(): void {
  const clerk = getClerk()
  if (clerk) {
    clerk.openSignUp({})
    return
  }
  if (typeof window !== "undefined") {
    void navigate("/sign-up")
  }
}

export function signOut(): Promise<void> | undefined {
  return getClerk()?.signOut()
}
