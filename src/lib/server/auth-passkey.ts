import { passkey } from "@better-auth/passkey"

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"])

/** Use only the configured URL, never request headers or an independent RP override. */
export function resolvePasskeySite(appUrl: string, isDevelopment: boolean) {
  const url = new URL(appUrl)
  const localDevelopment =
    isDevelopment && url.protocol === "http:" && loopbackHosts.has(url.hostname)

  if (
    url.username ||
    url.password ||
    (url.protocol !== "https:" && !localDevelopment)
  ) {
    throw new Error(
      "The configured auth URL must use HTTPS (HTTP loopback is only supported in development)"
    )
  }

  return { origin: url.origin, rpID: url.hostname }
}

export function createPasskeyPlugin(appUrl: string, isDevelopment: boolean) {
  return passkey({
    ...resolvePasskeySite(appUrl, isDevelopment),
    rpName: "Yozora",
    registration: { requireSession: true },
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
  })
}
