---
title: "Inside Yozora's Edge AVIF Media CDN & Postgres Failover"
description: "How we cut image payloads by over 85% with native Bun.Image encoding, Cloudflare R2 custom domains, and resilient catalog caching."
pubDate: 2026-12-05
category: "Engineering"
accent: "#22b8cf"
author:
  name: "Saku Shiina"
  role: "Systems & Infrastructure"
  handle: "@SakuShiina"
  avatar: "https://shiina.xyz/avatar.png"
highlights:
  - "Native Bun.Image encoding generates AVIF and WebP variants in memory with zero temp files"
  - "Immutable media assets served from media.yozora.moe with Smart Tiered Cache"
  - "Catalog mirror in Neon PostgreSQL insulates the site from upstream rate limits"
---

When you open an anime catalog page on mobile data, artwork accounts for nearly all downloaded bytes. Relying solely on third-party origins means you inherit their image compression choices, cache headers, and rate limits.

This week we rolled out our own media delivery pipeline and Postgres failover layer so Yozora stays instant even when upstream APIs throttle or wobble.

## Encoding AVIF & WebP in Memory with Bun

Instead of spawning heavy multi-step external toolchains on temporary disk files, our sync tool runs natively on Bun using `Bun.Image`:

- **Responsive srcset widths** (`230w`, `460w` for covers; `1280w` for wide banners) are resized in memory with `fit: "inside"` and `withoutEnlargement: true`.
- **Dual format output:** Every asset is encoded concurrently into compact **AVIF** and **WebP**, then wrapped inside standard `<picture>` elements with automatic legacy fallback.
- **Content-addressed keys:** Deterministically hashed prefixes allow `Cache-Control: public, max-age=31536000, immutable` headers without cache invalidation headaches.

## Edge Caching & Fail-Open Catalog Reads

Every asset lives behind our custom domain (`https://media.yozora.moe`) backed by Cloudflare R2 and **Smart Tiered Cache**. Once warmed at an upper-tier PoP, requests resolve from edge cache with zero origin bandwidth egress fees.

For metadata, Yozora pairs in-memory isolate caching and Cloudflare Workers edge caching with a **Neon PostgreSQL** catalog mirror—keeping browsing reliable even if AniList slows down during peak simulcast drops.
