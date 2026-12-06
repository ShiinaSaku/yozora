# Yozora Media Sync (`tools/media-sync`)

Native Bun TypeScript CLI (Bun 1.4.5+, zero external runtime dependencies beyond `@neondatabase/serverless`) that fetches official anime artwork (TMDB, Kitsu, MAL/Jikan, fallback AniList/AODB), resizes and pre-encodes compact AVIF & WebP sizes in memory via `Bun.Image`, uploads immutable objects to Cloudflare R2, and updates `media` columns in Neon Postgres.

## Prerequisites

- Bun 1.4.5+ (uses built-in `Bun.Image` for off-thread WebP/AVIF encoding; optional `avifenc` fallback on Linux hosts lacking system AVIF codecs)
- Env vars (via `.env` or shell): `DATABASE_URL`, optional `TMDB_API_KEY`, and either R2 S3 credentials (`R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) or authenticated Wrangler CLI (`--wrangler`).

## Usage

Test encoding locally (reads candidates from Neon, encodes AVIF/WebP into `./tmp-media`, skips DB writes):

```sh
bun run media:sync -- --scope entries --limit 10 --dry-run --out-dir tmp-media
```

Sync library & pinned showcase titles to Cloudflare R2 (`yozora-media`) and mark `media.assets_synced_at`:

```sh
bun run media:sync -- --scope entries --limit 250 --concurrency 4 --wrangler
```

Then ensure `PUBLIC_MEDIA_CDN_URL=https://media.yozora.moe` is set in Cloudflare Workers + `.env` so `<picture>` elements serve R2 `.avif` (with `.webp` fallback) directly from edge cache.
