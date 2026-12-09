import { strict as assert } from "node:assert"
import { test } from "node:test"
import { resolvePasskeySite } from "./auth-passkey"

test("pins the origin to the configured HTTPS site and RP ID to its exact hostname", () => {
  assert.deepEqual(
    resolvePasskeySite("https://auth.example.com:6443/", false),
    { origin: "https://auth.example.com:6443", rpID: "auth.example.com" }
  )
})

test("accepts HTTP loopback only in explicit development", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    const origin = `http://${host}:4321`
    assert.deepEqual(resolvePasskeySite(origin, true), { origin, rpID: host })
    assert.throws(() => resolvePasskeySite(origin, false), /must use HTTPS/)
  }
})

test("rejects insecure, misleading, and credential-bearing origins", () => {
  for (const url of [
    "http://yozora.moe",
    "http://localhost.example.com",
    "https://user:password@yozora.moe",
    "file:///tmp/app",
  ]) {
    assert.throws(() => resolvePasskeySite(url, true), /must use HTTPS/)
  }
})
