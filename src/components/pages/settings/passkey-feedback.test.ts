import { strict as assert } from "node:assert"
import { test } from "node:test"
import { describeRegistrationFailure } from "./passkey-feedback"

test("registration does not present native cancellation or timeout as an error", () => {
  for (const code of [
    "ERROR_CEREMONY_ABORTED",
    "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
    "REGISTRATION_CANCELLED",
  ]) {
    assert.equal(describeRegistrationFailure({ code }).kind, "status")
  }
  assert.match(
    describeRegistrationFailure({ name: "NotAllowedError" }).message,
    /canceled or could not finish/
  )
})

test("registration distinguishes unsupported, duplicate, and stale-session failures", () => {
  assert.match(
    describeRegistrationFailure({
      code: "ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT",
    }).message,
    /compatible passkey/
  )
  assert.match(
    describeRegistrationFailure({
      code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED",
    }).message,
    /already registered/
  )
  assert.match(
    describeRegistrationFailure({ code: "SESSION_NOT_FRESH" }).message,
    /Sign in again/
  )
  assert.equal(describeRegistrationFailure({ status: 500 }).kind, "error")
})
