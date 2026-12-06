import { execFile } from "node:child_process"
import { createHash, createHmac } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)
const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"

export interface AssetSink {
  put(key: string, contentType: string, data: Uint8Array): Promise<void>
}

export class LocalDirSink implements AssetSink {
  constructor(private readonly baseDir: string) {}

  async put(
    key: string,
    _contentType: string,
    data: Uint8Array
  ): Promise<void> {
    const target = join(this.baseDir, key)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, data)
  }
}

export class WranglerSink implements AssetSink {
  readonly wranglerBin: string
  readonly bucket: string

  constructor(bucket = "") {
    this.bucket = bucket.trim() || "yozora-media"
    const candidates = [
      join(process.cwd(), "node_modules", ".bin", "wrangler"),
      "wrangler",
    ]
    const resolved = candidates.find(
      (candidate) => candidate === "wrangler" || existsSync(candidate)
    )
    if (!resolved) {
      throw new Error("wrangler CLI binary not found")
    }
    this.wranglerBin = resolved
  }

  async put(key: string, contentType: string, data: Uint8Array): Promise<void> {
    const dir = await mkdtemp(join(tmpdir(), "yozora-r2-"))
    const tmpPath = join(dir, "object")
    try {
      await writeFile(tmpPath, data)
      const objectPath = `${this.bucket}/${key.replace(/^\/+/, "")}`
      await execFileAsync(this.wranglerBin, [
        "r2",
        "object",
        "put",
        objectPath,
        "--file",
        tmpPath,
        "--remote",
        "--ct",
        contentType,
        "--cc",
        IMMUTABLE_CACHE_CONTROL,
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}

export class R2Sink implements AssetSink {
  private readonly endpoint: string
  private readonly bucket: string
  private readonly accessKey: string
  private readonly secretKey: string

  constructor(
    endpoint: string,
    bucket: string,
    accessKey: string,
    secretKey: string
  ) {
    this.endpoint = endpoint.trim().replace(/\/+$/, "")
    this.bucket = bucket.trim()
    this.accessKey = accessKey.trim()
    this.secretKey = secretKey.trim()
    if (!this.endpoint || !this.bucket || !this.accessKey || !this.secretKey) {
      throw new Error(
        "R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are required"
      )
    }
  }

  async put(key: string, contentType: string, data: Uint8Array): Promise<void> {
    const cleanKey = key.replace(/^\/+/, "")
    const objectUrl = new URL(
      `${this.endpoint}/${encodeURIComponent(this.bucket)}/${encodeS3Path(cleanKey)}`
    )
    const headers = buildSignedPutHeaders(
      objectUrl,
      this.accessKey,
      this.secretKey,
      contentType,
      IMMUTABLE_CACHE_CONTROL,
      data
    )

    const response = await fetch(objectUrl, {
      method: "PUT",
      headers,
      body: data as BodyInit,
      signal: AbortSignal.timeout(30_000),
    })

    if (!response.ok) {
      const body = await response.text().catch(() => "")
      throw new Error(
        `R2 PUT ${cleanKey} failed (${response.status}): ${body.trim().slice(0, 500)}`
      )
    }
  }
}

function hmacSha256(key: Uint8Array | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest()
}

function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex")
}

export function buildSignedPutHeaders(
  url: URL,
  accessKey: string,
  secretKey: string,
  contentType: string,
  cacheControl: string,
  payload: Uint8Array,
  now = new Date()
): Record<string, string> {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "")
  const dateStamp = iso.slice(0, 8)
  const payloadHash = sha256Hex(payload)
  const region = "auto"
  const service = "s3"

  const headerMap: Record<string, string> = {
    "cache-control": cacheControl,
    "content-type": contentType,
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": iso,
  }

  const keys = Object.keys(headerMap).sort()
  const canonicalHeaders = keys.map((k) => `${k}:${headerMap[k]}\n`).join("")
  const signedHeaders = keys.join(";")
  const canonicalUri = url.pathname || "/"
  const rawQuery = url.search.startsWith("?") ? url.search.slice(1) : ""

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    rawQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n")

  const scope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    iso,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n")

  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp)
  const kRegion = hmacSha256(kDate, region)
  const kService = hmacSha256(kRegion, service)
  const signingKey = hmacSha256(kService, "aws4_request")
  const signature = hmacSha256(signingKey, stringToSign).toString("hex")

  return {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
    "x-amz-date": iso,
    "x-amz-content-sha256": payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  }
}

function encodeS3Path(cleanKey: string): string {
  return cleanKey
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/")
}
