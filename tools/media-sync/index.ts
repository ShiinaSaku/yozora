import { existsSync, readFileSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import {
  downloadImage,
  type EncodedAssetSet,
  type EncoderConfig,
  encodeVariants,
} from "./encode"
import { NeonMediaStore } from "./neon"
import { type AssetSink, LocalDirSink, R2Sink, WranglerSink } from "./r2"
import { ArtworkResolver } from "./sources"

function loadDotEnv(path: string): void {
  if (!existsSync(path)) return
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const eq = line.indexOf("=")
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (key && !process.env[key]) {
      process.env[key] = val
    }
  }
}

async function uploadSet(sink: AssetSink, set: EncodedAssetSet): Promise<void> {
  for (const variant of set.variants) {
    await sink.put(
      `${set.assetKey}${variant.suffix}`,
      variant.contentType,
      variant.data
    )
  }
}

async function resolveSink(options: {
  outDir: string
  dryRun: boolean
  useWrangler: boolean
  bucket: string
}): Promise<{ sink: AssetSink; cleanup?: () => Promise<void> }> {
  if (options.outDir) {
    return { sink: new LocalDirSink(options.outDir) }
  }
  if (options.dryRun) {
    const dir = await mkdtemp(join(tmpdir(), "yozora-dryrun-"))
    return {
      sink: new LocalDirSink(dir),
      cleanup: () => rm(dir, { recursive: true, force: true }),
    }
  }

  const bucket = options.bucket.trim() || process.env.R2_BUCKET?.trim() || ""
  if (options.useWrangler || !process.env.R2_ACCESS_KEY_ID) {
    try {
      return { sink: new WranglerSink(bucket) }
    } catch (wranglerError) {
      return {
        sink: new R2Sink(
          process.env.R2_ENDPOINT ?? "",
          bucket,
          process.env.R2_ACCESS_KEY_ID ?? "",
          process.env.R2_SECRET_ACCESS_KEY ?? ""
        ),
        ...(wranglerError ? {} : {}),
      }
    }
  }

  return {
    sink: new R2Sink(
      process.env.R2_ENDPOINT ?? "",
      bucket,
      process.env.R2_ACCESS_KEY_ID ?? "",
      process.env.R2_SECRET_ACCESS_KEY ?? ""
    ),
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      scope: { type: "string", default: "entries" },
      limit: { type: "string", default: "100" },
      concurrency: { type: "string", default: "4" },
      force: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      wrangler: { type: "boolean", default: false },
      bucket: { type: "string", default: "" },
      "out-dir": { type: "string", default: "" },
      "avif-quality": { type: "string", default: "60" },
      "avif-speed": { type: "string", default: "6" },
      "webp-quality": { type: "string", default: "80" },
      "env-file": { type: "string", default: ".env" },
    },
  })

  loadDotEnv(values["env-file"])

  const databaseUrl = process.env.DATABASE_URL ?? ""
  if (!databaseUrl) {
    console.error("DATABASE_URL is required (set in environment or --env-file)")
    process.exit(1)
  }

  const scope = values.scope
  const limit = Math.max(1, Number(values.limit) || 100)
  const concurrency = Math.max(1, Number(values.concurrency) || 4)
  const force = values.force
  const dryRun = values["dry-run"]
  const encCfg: EncoderConfig = {
    avifQuality: Number(values["avif-quality"]) || 60,
    avifSpeed: Number(values["avif-speed"]) || 6,
    webpQuality: Number(values["webp-quality"]) || 80,
  }

  const store = new NeonMediaStore(databaseUrl)
  const { sink, cleanup } = await resolveSink({
    outDir: values["out-dir"],
    dryRun,
    useWrangler: values.wrangler,
    bucket: values.bucket,
  })

  try {
    const candidates = await store.loadCandidates(scope, limit, force)
    if (candidates.length === 0) {
      console.log("No unsynced candidates found.")
      return
    }

    const cacheDir = join(process.cwd(), "tools", "media-sync", ".cache")
    const resolver = new ArtworkResolver(
      process.env.TMDB_API_KEY ?? "",
      cacheDir
    )

    console.log(
      `Processing ${candidates.length} media candidates (scope=${scope} concurrency=${concurrency} dryRun=${dryRun})`
    )

    let cursor = 0
    let synced = 0
    let failed = 0
    let srcTotal = 0
    let avifTotal = 0
    let webpTotal = 0

    async function processOne(
      item: (typeof candidates)[number]
    ): Promise<void> {
      const art = await resolver.resolve(item)
      if (!art.coverUrl) {
        failed += 1
        return
      }

      const tryVariant = async (
        kind: string,
        url: string,
        widths: number[],
        preserveAlpha: boolean
      ): Promise<string> => {
        if (!url) return ""
        try {
          const raw = await downloadImage(url)
          const set = await encodeVariants(
            kind,
            item.id,
            raw,
            widths,
            preserveAlpha,
            encCfg
          )
          srcTotal += set.sourceBytes
          avifTotal += set.avifBytes
          webpTotal += set.webpBytes
          await uploadSet(sink, set)
          return set.assetKey
        } catch {
          return ""
        }
      }

      const [coverKey, bannerKey, clearlogoKey] = await Promise.all([
        tryVariant("c", art.coverUrl, [230, 460], false),
        tryVariant("b", art.bannerUrl, [1280], false),
        tryVariant("l", art.clearlogoUrl, [600], true),
      ])

      if (!coverKey && !bannerKey) {
        failed += 1
        return
      }

      if (!dryRun) {
        try {
          await store.markAssetsSynced(
            item.id,
            coverKey,
            bannerKey,
            clearlogoKey,
            art.source
          )
        } catch (err) {
          console.warn(
            `[WARN] DB mark synced failed for media id=${item.id} (${item.title}):`,
            err instanceof Error ? err.message : err
          )
          failed += 1
          return
        }
      }

      synced += 1
      if (synced % 10 === 0 || synced === candidates.length) {
        console.log(
          `Progress: ${synced}/${candidates.length} synced (source=${(srcTotal / 1048576).toFixed(2)} MB avif=${(avifTotal / 1048576).toFixed(2)} MB webp=${(webpTotal / 1048576).toFixed(2)} MB)`
        )
      }
    }

    const workers = Array.from(
      { length: Math.min(concurrency, candidates.length) },
      async () => {
        while (cursor < candidates.length) {
          const item = candidates[cursor]
          cursor += 1
          if (item) await processOne(item)
        }
      }
    )

    await Promise.all(workers)
    console.log(
      `Done: synced=${synced} failed=${failed} source=${srcTotal}B avif=${avifTotal}B webp=${webpTotal}B`
    )
  } finally {
    await cleanup?.()
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
