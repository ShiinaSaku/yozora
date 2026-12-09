import { createAuthClient } from "better-auth/svelte"
import { emailOTPClient, magicLinkClient } from "better-auth/client/plugins"
import { passkeyClient } from "@better-auth/passkey/client"
import { derived } from "svelte/store"
import { navigate } from "astro:transitions/client"
import { clearUserQueryCache } from "@/lib/query/client"

export const authClient = createAuthClient({
  plugins: [magicLinkClient(), emailOTPClient(), passkeyClient()],
})
const sessionStore = authClient.useSession()

/**
 * Client-side Better Auth stores compatible with `$authStore`, `$isLoadedStore`,
 * and `$userStore` across Svelte 5 islands.
 */
export const isLoadedStore = derived(
  sessionStore,
  ($session) => !$session.isPending
)

export const userStore = derived(
  sessionStore,
  ($session) => $session.data?.user ?? null
)

export const authStore = derived(sessionStore, ($session) => ({
  userId: $session.data?.user?.id ?? null,
  sessionId: $session.data?.session?.id ?? null,
}))

export async function refreshSession(): Promise<void> {
  if (typeof window === "undefined") return
  await sessionStore.get().refetch()
}

export function openSignIn(): void {
  if (typeof window === "undefined") return
  const current = `${window.location.pathname}${window.location.search}`
  const target =
    current && !current.startsWith("/sign-")
      ? `/sign-in?redirect=${encodeURIComponent(current)}`
      : "/sign-in"
  void navigate(target)
}

export function openSignUp(): void {
  if (typeof window === "undefined") return
  void navigate("/sign-up")
}

export async function signOut(): Promise<void> {
  clearUserQueryCache()
  await authClient.signOut()
  await refreshSession()
  if (typeof window !== "undefined") {
    void navigate("/")
  }
}
