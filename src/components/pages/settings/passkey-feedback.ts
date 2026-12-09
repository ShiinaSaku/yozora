import { isPasskeyCancellation } from "@/lib/passkeys"

type PasskeyError = { code?: string; name?: string; status?: number }

export function describeRegistrationFailure(error: PasskeyError) {
  // SimpleWebAuthn wraps NotAllowedError in a passthrough code. That error can
  // also mean the prompt timed out or the device could not complete the request.
  if (
    isPasskeyCancellation(error.code) ||
    error.code === "REGISTRATION_CANCELLED" ||
    error.code === "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY" ||
    error.name === "AbortError" ||
    error.name === "NotAllowedError"
  ) {
    return {
      kind: "status",
      message:
        "Passkey setup was canceled or could not finish. No passkey was added.",
    } as const
  }

  let message = "Could not add a passkey. Check your connection and try again."
  if (
    error.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" ||
    error.code === "PREVIOUSLY_REGISTERED"
  ) {
    message =
      "This passkey is already registered. Choose another passkey or security key."
  } else if (
    error.code ===
      "ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT" ||
    error.code === "ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT" ||
    error.code === "ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG" ||
    error.name === "NotSupportedError"
  ) {
    message =
      "This device or security key cannot create a compatible passkey. Try another one."
  } else if (error.code === "SESSION_NOT_FRESH" || error.status === 401) {
    message = "Sign in again before adding a passkey."
  }
  return { kind: "error", message } as const
}
