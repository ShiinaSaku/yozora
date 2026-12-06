---
type: Concept
title: Layered Caching & Media Pipeline
description: Three-layer caching, Neon PostgreSQL catalog mirror failover, and Cloudflare R2 pre-encoded AVIF/WebP image delivery.
resource: https://yozora.moe/about
tags: [resilience, caching, postgresql, r2, avif, cdn]
timestamp: 2026-12-06T00:00:00Z
---

# Layered Caching & Media Pipeline

Yozora keeps pages fast and resilient across edge PoPs by combining multi-tier caching with a PostgreSQL catalog mirror and dedicated R2 media CDN.

## Architecture

1. **L1 In-Memory Cache**: Per-isolate LRU maps with single-flight promise deduplication prevent duplicate upstream calls during traffic bursts.
2. **L2 Edge Cache & CDN Rules**: Cloudflare Workers Cache API and CDN `stale-while-revalidate` cache headers keep HTML and API responses instant at the edge.
3. **L3 Neon PostgreSQL Catalog Mirror**: Normalized catalog metadata synced via Drizzle ORM provides resilient read failover if upstream GraphQL APIs throttle or experience downtime.
4. **R2 AVIF/WebP Edge Media (`media.yozora.moe`)**: Cover posters and banners are pre-encoded concurrently via `Bun.Image` into responsive AVIF and WebP variants and served with `immutable` 1-year edge cache headers.
