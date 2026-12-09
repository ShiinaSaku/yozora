const localBase = "https://redirect.invalid"

/** Return a same-origin path safe to pass to both Astro and the auth client. */
export function safeAuthRedirect(target: string | null | undefined): string {
  if (!target?.startsWith("/") || target.startsWith("//")) return "/"
  for (const char of target) {
    const code = char.charCodeAt(0)
    if (char === "\\" || code < 32 || code === 127) return "/"
  }
  const url = new URL(target, localBase)
  if (url.origin !== localBase || url.pathname.startsWith("//")) return "/"
  return `${url.pathname}${url.search}${url.hash}`
}
