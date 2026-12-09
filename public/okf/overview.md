---
type: Concept
title: Platform Overview
description: Architecture, identity, watchlist migration, and mission of the Yozora anime discovery platform.
resource: https://yozora.moe/about
tags: [anime, architecture, yozora, discovery, anilist-sync]
timestamp: 2026-12-06T00:00:00Z
---

# Yozora (よぞら) — Platform Overview

[Yozora](https://yozora.moe) is a free, ad-free anime catalog, Japanese broadcast radar, creditless OP/ED theme radio, and personal watchlist tracker. It unifies seasonal charts, countdowns, theme playback, one-click AniList imports, and profile taste comparisons without paywalls or third-party trackers.

## Core Architectural Pillars

1. **Performance**: Built with Astro 7 islands and Svelte 5 on Cloudflare Workers, pairing static prerendered pages with per-route edge caching.
2. **Resilience**: Backed by the [layered cache & Postgres mirror](dual-engine-failover.md) plus Cloudflare R2 pre-encoded AVIF imagery.
3. **Accuracy**: Real-time broadcast timetables and `.ics` calendar feeds powered by the [Live Airing Radar](airing-radar.md).
4. **Media Craft**: Continuous [Creditless Theme Player & Radio](theme-player.md) selecting the highest available resolution and lightweight `.ogg` audio streams.
5. **Open & Private**: 100% free and MIT licensed ([Pricing Specification](pricing.md)), supporting one-click AniList imports, MAL XML imports, and `?compare=` taste matching.
