import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"
import { deriveAssetKey, encodeVariants } from "./encode"
import { buildSignedPutHeaders } from "./r2"
import { pickTMDBImage } from "./sources"

describe("media-sync", () => {
  test("deriveAssetKey produces deterministic prefixed keys", () => {
    const payload = new TextEncoder().encode("sample-anime-poster-bytes")
    const a = deriveAssetKey("c", 21, payload)
    const b = deriveAssetKey("c", 21, payload)
    assert.equal(a, b)
    assert.ok(a.startsWith("c/21/"))
  })

  test("pickTMDBImage prefers textless backdrops and English posters", () => {
    const imgs = [
      { file_path: "/ja.jpg", iso_639_1: "ja", vote_average: 9.0 },
      { file_path: "/en.jpg", iso_639_1: "en", vote_average: 6.0 },
      { file_path: "/clean.jpg", iso_639_1: "", vote_average: 7.0 },
    ]

    assert.equal(pickTMDBImage(imgs, true), "/clean.jpg")
    assert.equal(pickTMDBImage(imgs, false), "/en.jpg")
  })

  test("buildSignedPutHeaders formats AWS SigV4 authorization cleanly", () => {
    const body = new TextEncoder().encode("avif-payload")
    const url = new URL(
      "https://acct.r2.cloudflarestorage.com/yozora-media/c/21/abc-230.avif"
    )
    const now = new Date("2026-12-04T12:00:00.000Z")

    const headers = buildSignedPutHeaders(
      url,
      "testkey",
      "testsecret",
      "image/avif",
      "public, max-age=31536000, immutable",
      body,
      now
    )

    assert.ok(
      headers.Authorization.startsWith(
        "AWS4-HMAC-SHA256 Credential=testkey/20261204/auto/s3/aws4_request, "
      )
    )
    assert.ok(
      headers.Authorization.includes(
        "SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date"
      )
    )
  })

  test("encodeVariants produces compact AVIF & WebP via Bun.Image", async () => {
    if (
      typeof (globalThis as { Bun?: { Image?: unknown } }).Bun?.Image ===
      "undefined"
    ) {
      return
    }
    const sample = new Uint8Array(
      readFileSync(join(process.cwd(), "public", "favicon-192.png"))
    )

    try {
      const set = await encodeVariants("c", 1, sample, [120, 192], false, {
        avifQuality: 60,
        webpQuality: 80,
      })
      assert.equal(set.variants.length, 4)
      assert.ok(set.avifBytes > 0)
      assert.ok(set.webpBytes > 0)
    } catch (error) {
      // Minimal Linux runners may lack native libavif and `avifenc`.
      const msg = error instanceof Error ? error.message : String(error)
      if (!/avifenc|ERR_IMAGE_FORMAT_UNSUPPORTED/i.test(msg)) {
        throw error
      }
    }
  })
})
