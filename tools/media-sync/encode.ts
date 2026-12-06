import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export interface EncoderConfig {
  avifQuality: number
  webpQuality: number
  /** Used only when falling back to external `avifenc` on hosts lacking native AVIF. */
  avifSpeed?: number
}

interface EncodedVariant {
  suffix: string
  contentType: "image/avif" | "image/webp"
  data: Uint8Array
}

export interface EncodedAssetSet {
  assetKey: string
  sourceBytes: number
  avifBytes: number
  webpBytes: number
  variants: EncodedVariant[]
}

interface BunImageEncoder {
  bytes(): Promise<Uint8Array>
}

interface BunImageInstance {
  resize(
    width?: number,
    height?: number,
    options?: {
      fit?: "fill" | "inside" | "cover"
      withoutEnlargement?: boolean
    }
  ): BunImageInstance
  avif(options?: { quality?: number }): BunImageEncoder
  webp(options?: { quality?: number }): BunImageEncoder
  png(): BunImageEncoder
}

interface BunImageConstructor {
  new (
    input: Uint8Array | ArrayBuffer | ArrayBufferView | string
  ): BunImageInstance
}

function getBunImage(): BunImageConstructor {
  const ctor = (globalThis as { Bun?: { Image?: BunImageConstructor } }).Bun
    ?.Image
  if (!ctor) {
    throw new Error(
      "Bun.Image is required (run with Bun 1.3.14+ / 1.4.5+ via `bun run media:sync`)"
    )
  }
  return ctor
}

export async function downloadImage(rawUrl: string): Promise<Uint8Array> {
  const response = await fetch(rawUrl, {
    headers: {
      "User-Agent": "YozoraMediaSync/2.0 (+https://yozora.moe)",
      Accept: "image/avif,image/webp,image/png,image/jpeg,*/*",
    },
    signal: AbortSignal.timeout(25_000),
  })

  if (!response.ok) {
    throw new Error(`fetch ${rawUrl} returned ${response.status}`)
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase()
  if (
    contentType &&
    !contentType.startsWith("image/") &&
    !contentType.includes("octet-stream")
  ) {
    throw new Error(`non-image content-type "${contentType}" from ${rawUrl}`)
  }

  const data = new Uint8Array(await response.arrayBuffer())
  if (data.byteLength > 20 << 20) {
    throw new Error(`image payload too large (${data.byteLength} bytes)`)
  }
  if (data.byteLength < 256) {
    throw new Error(`image payload too small (${data.byteLength} bytes)`)
  }
  return data
}

function shortHash(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex").slice(0, 10)
}

/** Deterministic content-addressed prefix (`c/21/a1b2c3d4e5`). */
export function deriveAssetKey(
  kind: string,
  mediaId: number,
  sourceData: Uint8Array
): string {
  return `${kind}/${mediaId}/${shortHash(sourceData)}`
}

async function encodeAvifWithFallback(
  resized: BunImageInstance,
  preserveAlpha: boolean,
  cfg: EncoderConfig
): Promise<Uint8Array> {
  try {
    return await resized.avif({ quality: cfg.avifQuality }).bytes()
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined
    if (code !== "ERR_IMAGE_FORMAT_UNSUPPORTED") {
      throw error
    }

    // Minimal Linux runners may lack native libavif codecs in Bun.Image;
    // serialize a resized PNG via Bun.Image and invoke `avifenc` if available.
    const pngBytes = await resized.png().bytes()
    const tempDir = await mkdtemp(join(tmpdir(), "yozora-avif-"))
    try {
      const inPath = join(tempDir, "in.png")
      const outPath = join(tempDir, "out.avif")
      await writeFile(inPath, pngBytes)
      await execFileAsync("avifenc", [
        "-q",
        String(cfg.avifQuality),
        "-s",
        String(cfg.avifSpeed ?? 6),
        "-y",
        preserveAlpha ? "444" : "420",
        inPath,
        outPath,
      ])
      return new Uint8Array(await readFile(outPath))
    } finally {
      await rm(tempDir, { recursive: true, force: true })
    }
  }
}

export async function encodeVariants(
  kind: string,
  mediaId: number,
  source: Uint8Array,
  widths: number[],
  preserveAlpha: boolean,
  cfg: EncoderConfig
): Promise<EncodedAssetSet> {
  if (widths.length === 0) {
    throw new Error("at least one width is required")
  }

  const BunImage = getBunImage()
  const assetKey = deriveAssetKey(kind, mediaId, source)
  const variants: EncodedVariant[] = []
  let avifBytesTotal = 0
  let webpBytesTotal = 0

  for (const width of widths) {
    const resized = new BunImage(source).resize(width, undefined, {
      fit: "inside",
      withoutEnlargement: true,
    })

    const [avifBytes, webpBytes] = await Promise.all([
      encodeAvifWithFallback(resized, preserveAlpha, cfg),
      resized.webp({ quality: cfg.webpQuality }).bytes(),
    ])

    avifBytesTotal += avifBytes.byteLength
    webpBytesTotal += webpBytes.byteLength

    variants.push(
      {
        suffix: `-${width}.avif`,
        contentType: "image/avif",
        data: avifBytes,
      },
      {
        suffix: `-${width}.webp`,
        contentType: "image/webp",
        data: webpBytes,
      }
    )
  }

  return {
    assetKey,
    sourceBytes: source.byteLength,
    avifBytes: avifBytesTotal,
    webpBytes: webpBytesTotal,
    variants,
  }
}
