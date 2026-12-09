import { strict as assert } from "node:assert"
import { test } from "node:test"
import {
  buildMagicLinkEmail,
  buildOtpEmail,
  buildResetPasswordEmail,
  buildVerificationEmail,
  getEmailFrom,
  isEmailConfigured,
  sendOtpEmail,
} from "./email"

test("magic link email carries the URL and a plain-text fallback", () => {
  const url = "https://yozora.moe/api/auth/magic-link/verify?token=abc&x=1"
  const mail = buildMagicLinkEmail(url)

  assert.match(mail.subject, /sign-in link/i)
  assert.ok(mail.html.includes("https://yozora.moe/api/auth/magic-link/verify"))
  // The `&` in the query must be escaped in HTML but intact in the text part.
  assert.ok(mail.html.includes("&amp;x=1"))
  assert.ok(mail.text.includes(url))
  assert.ok(mail.text.includes("Yozora"))
})

test("verification email mentions the one hour expiry", () => {
  const mail = buildVerificationEmail("https://yozora.moe/verify")
  assert.match(mail.subject, /confirm/i)
  assert.match(mail.text, /1 hour/)
  assert.ok(mail.html.includes("https://yozora.moe/verify"))
})

test("reset email is single-use and links to the reset page", () => {
  const mail = buildResetPasswordEmail(
    "https://yozora.moe/reset-password?token=tok_123"
  )
  assert.match(mail.subject, /reset/i)
  assert.ok(
    mail.text.includes("https://yozora.moe/reset-password?token=tok_123")
  )
  assert.match(mail.text, /works once/i)
})

test("OTP email renders the code for each flow", () => {
  for (const type of [
    "sign-in",
    "email-verification",
    "forget-password",
    "change-email",
  ] as const) {
    const mail = buildOtpEmail("428913", type)
    assert.ok(mail.html.includes("428913"), `${type} html is missing the code`)
    assert.ok(mail.text.includes("428913"), `${type} text is missing the code`)
    assert.match(mail.subject, /yozora/i)
    assert.match(mail.html, /5 minutes/)
  }
})

test("OTP email escapes a hostile code instead of injecting markup", () => {
  const mail = buildOtpEmail("<script>alert(1)</script>", "sign-in")
  assert.ok(!mail.html.includes("<script>alert(1)</script>"))
  assert.ok(mail.html.includes("&lt;script&gt;"))
})

test("Resend delivery uses the configured sender without a live fetch", async () => {
  const previous = {
    from: process.env.EMAIL_FROM,
    key: process.env.RESEND_API_KEY,
    fetch: globalThis.fetch,
  }
  process.env.EMAIL_FROM = "Yozora <no-reply@example.test>"
  process.env.RESEND_API_KEY = "re_isolated_test"
  globalThis.fetch = async (request: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(request, "https://api.resend.com/emails")
    assert.equal(
      new Headers(init?.headers).get("authorization"),
      "Bearer re_isolated_test"
    )
    const body = JSON.parse(String(init?.body))
    assert.equal(body.from, "Yozora <no-reply@example.test>")
    assert.deepEqual(body.to, ["owner@example.test"])
    assert.match(body.text, /123456/)
    assert.doesNotMatch(body.subject, /123456/)
    return Response.json({ id: "test-message" })
  }
  try {
    assert.deepEqual(
      await sendOtpEmail({
        to: "owner@example.test",
        otp: "123456",
        type: "sign-in",
      }),
      {
        delivered: true,
        id: "test-message",
      }
    )
  } finally {
    globalThis.fetch = previous.fetch
    if (previous.key === undefined) delete process.env.RESEND_API_KEY
    else process.env.RESEND_API_KEY = previous.key
    if (previous.from === undefined) delete process.env.EMAIL_FROM
    else process.env.EMAIL_FROM = previous.from
  }
})

test("transactional email requires an explicit valid sender and key", () => {
  const previous = process.env.EMAIL_FROM
  const previousKey = process.env.RESEND_API_KEY
  process.env.RESEND_API_KEY = "re_isolatedtest"
  delete process.env.EMAIL_FROM
  try {
    assert.equal(getEmailFrom(), undefined)
    assert.equal(isEmailConfigured(), false)
    process.env.EMAIL_FROM = "Yozora <hello@yozora.moe>"
    assert.equal(getEmailFrom(), "Yozora <hello@yozora.moe>")
    assert.equal(isEmailConfigured(), true)
    delete process.env.RESEND_API_KEY
    assert.equal(isEmailConfigured(), false)
    process.env.EMAIL_FROM = "not-an-address"
    assert.equal(getEmailFrom(), undefined)
    assert.equal(isEmailConfigured(), false)
  } finally {
    if (previousKey === undefined) delete process.env.RESEND_API_KEY
    else process.env.RESEND_API_KEY = previousKey
    if (previous === undefined) delete process.env.EMAIL_FROM
    else process.env.EMAIL_FROM = previous
  }
})
