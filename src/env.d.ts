/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    user: import("better-auth").User | null
    session: import("better-auth").Session | null
    auth: () => Promise<{
      isAuthenticated: boolean
      userId: string | null
      sessionId: string | null
    }>
  }
}
