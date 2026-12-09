import { strict as assert } from "node:assert"
import { test } from "node:test"
import { betterAuth } from "better-auth"
import { memoryAdapter } from "better-auth/adapters/memory"
import { emailOTP } from "better-auth/plugins/email-otp"
import {
  blockedLegacyEmailPaths,
  createEmailAuthHooks,
  emailAuthDigest,
} from "./auth-email-policy"

const baseURL = "https://auth.example.test"
const secret = "test-only-digest-key-never-use-in-production"

function fixture(available = true) {
  let allowSend = true
  const deliveries: { email: string; otp: string; type: string }[] = []
  const store = { user: [], account: [], session: [], verification: [] }
  const auth = betterAuth({
    baseURL,
    secret,
    database: memoryAdapter(store),
    rateLimit: { enabled: false },
    emailAndPassword: { enabled: true },
    disabledPaths: blockedLegacyEmailPaths,
    hooks: createEmailAuthHooks({
      available: () => available,
      reserve: async () => allowSend,
    }),
    emailVerification: { autoSignInAfterVerification: false },
    plugins: [
      emailOTP({
        disableSignUp: true,
        allowedAttempts: 3,
        expiresIn: 300,
        changeEmail: { enabled: true, verifyCurrentEmail: true },
        storeOTP: { hash: async (otp) => emailAuthDigest(secret, "otp", otp) },
        async sendVerificationOTP(data) {
          deliveries.push(data)
        },
      }),
    ],
  })
  const post = (path: string, body: unknown, cookie?: string) =>
    auth.handler(
      new Request(`${baseURL}/api/auth${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: baseURL,
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      })
    )
  const signUp = (email: string) =>
    post("/sign-up/email", {
      email,
      name: "Test User",
      password: "a-test-password",
      emailVerified: true,
    })
  return {
    auth,
    deliveries,
    post,
    signUp,
    denyDelivery: () => {
      allowSend = false
    },
  }
}

const requestOtp = "/email-otp/send-verification-otp"
const useOtp = "/sign-in/email-otp"
const verify = "/email-otp/verify-email"

function cookie(response: Response) {
  const value = response.headers.get("set-cookie")?.split(";", 1)[0]
  assert.ok(value)
  return value
}

test("OTP sign-in neither creates nor promotes accounts even when a valid code exists", async () => {
  const f = fixture()
  const email = "unverified@example.test"
  const signup = await f.signUp(email)
  assert.equal(signup.status, 200)
  const created = (await signup.json()) as {
    user: { id: string; emailVerified: boolean }
    token: string
  }
  assert.ok(created.token)
  assert.equal(created.user.emailVerified, false)
  const results = await Promise.all(
    [email, "unknown@example.test"].map((address) =>
      f.post(requestOtp, { email: address, type: "sign-in" })
    )
  )
  for (const response of results)
    assert.deepEqual(await response.json(), { success: true })
  assert.equal(f.deliveries.length, 0)
  // Seed inside Better Auth to exercise the actual redemption path without
  // running the send guard, as if a legacy verification record remained.
  const otp = await f.auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  })
  const rejected = await f.post(useOtp, { email, otp })
  assert.equal(rejected.status, 400)
  assert.equal(rejected.headers.get("set-cookie"), null)
  assert.equal(
    ((await rejected.json()) as { code: string }).code,
    "INVALID_OTP"
  )
  const stillUnverified = await (
    await f.auth.$context
  ).internalAdapter.findUserById(created.user.id)
  assert.equal(stillUnverified?.emailVerified, false)
  const password = await f.post("/sign-in/email", {
    email,
    password: "a-test-password",
  })
  assert.equal(password.status, 200)
})

test("matching signed-in owner can verify without a new session, then sign in with a one-use OTP", async () => {
  const f = fixture()
  const email = "owner@example.test"
  const signup = await f.signUp(email)
  const sessionCookie = cookie(signup)
  const request = { email, type: "email-verification" }
  assert.equal((await f.post(requestOtp, request)).status, 401)
  assert.equal(
    (
      await f.post(
        requestOtp,
        { ...request, email: "wrong@example.test" },
        sessionCookie
      )
    ).status,
    401
  )
  assert.equal((await f.post(requestOtp, request, sessionCookie)).status, 200)
  const code = f.deliveries[0].otp
  assert.equal((await f.post(verify, { email, otp: code })).status, 401)
  const result = await f.post(verify, { email, otp: code }, sessionCookie)
  assert.equal(result.status, 200)
  const verified = (await result.json()) as {
    user: { emailVerified: boolean }
    token: string | null
  }
  assert.equal(verified.user.emailVerified, true)
  assert.equal(verified.token, null)
  const sent = await f.post(requestOtp, { email, type: "sign-in" })
  assert.deepEqual(await sent.json(), { success: true })
  const signin = { email, otp: f.deliveries[1].otp }
  assert.equal((await f.post(useOtp, signin)).status, 200)
  assert.equal((await f.post(useOtp, signin)).status, 400)
})

test("email change cannot bypass either mailbox", async () => {
  const f = fixture()
  const email = "owner@example.test"
  const newEmail = "new@example.test"
  const session = cookie(await f.signUp(email))
  const adapter = (await f.auth.$context).internalAdapter
  const owner = (await adapter.findUserByEmail(email))?.user
  assert.ok(owner)
  const begin = "/email-otp/request-email-change"
  const commit = "/email-otp/change-email"
  assert.equal(
    (await f.post("/change-email", { newEmail }, session)).status,
    404
  )
  assert.equal(
    (await f.post(begin, { newEmail, otp: "000000" }, session)).status,
    401
  )
  await adapter.updateUser(owner.id, { emailVerified: true })
  assert.equal((await f.post(begin, { newEmail }, session)).status, 400)
  assert.equal(
    (await f.post(requestOtp, { email, type: "email-verification" }, session))
      .status,
    200
  )
  const currentOtp = f.deliveries[0].otp
  assert.equal(
    (await f.post(begin, { newEmail, otp: currentOtp }, session)).status,
    200
  )
  assert.equal((await adapter.findUserById(owner.id))?.email, email)
  assert.equal(f.deliveries[1].email, newEmail)
  const newOtp = f.deliveries[1].otp
  assert.equal((await f.post(commit, { newEmail, otp: newOtp })).status, 401)
  assert.equal(
    (await f.post(commit, { newEmail, otp: newOtp }, session)).status,
    200
  )
  assert.equal((await adapter.findUserById(owner.id))?.email, newEmail)
})

test("unconfigured and capped email requests are generic and send nothing", async () => {
  for (const configured of [false, true]) {
    const f = fixture(configured)
    const email = "owner@example.test"
    await f.signUp(email)
    const adapter = (await f.auth.$context).internalAdapter
    const account = (await adapter.findUserByEmail(email))?.user
    assert.ok(account)
    await adapter.updateUser(account.id, { emailVerified: true })
    f.denyDelivery()
    const result = await f.post(requestOtp, { email, type: "sign-in" })
    assert.deepEqual(await result.json(), { success: true })
    assert.equal(f.deliveries.length, 0)
  }
})
