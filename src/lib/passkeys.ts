/**
 * Small capability probes for WebAuthn.
 *
 * Passkeys need a secure context (`https:` or `localhost`) and a browser
 * exposing `PublicKeyCredential`. Conditional UI (passkeys inside the email
 * field's autofill) is a separate, newer capability, so it is detected on its
 * own instead of assumed from the first check.
 */

type ConditionalMediationApi = {
  isConditionalMediationAvailable?: () => boolean | Promise<boolean>
}

export function isPasskeySupported(): boolean {
  if (typeof window === "undefined" || !window.isSecureContext) return false
  return (
    typeof (window as { PublicKeyCredential?: unknown }).PublicKeyCredential !==
    "undefined"
  )
}

export async function isConditionalMediationSupported(): Promise<boolean> {
  if (!isPasskeySupported()) return false
  const api = (
    window as unknown as { PublicKeyCredential: ConditionalMediationApi }
  ).PublicKeyCredential
  if (typeof api.isConditionalMediationAvailable !== "function") return false
  try {
    return await api.isConditionalMediationAvailable()
  } catch {
    return false
  }
}

/** A cancelled prompt is not an error worth showing. */
export function isPasskeyCancellation(code: string | undefined): boolean {
  return code === "AUTH_CANCELLED" || code === "ERROR_CEREMONY_ABORTED"
}
