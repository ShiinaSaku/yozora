---
layout: ../layouts/MarkdownLayout.astro
title: "Pricing & Open Access | Yozora"
description: "Yozora is 100% free and open source under the MIT License: no ads, no trackers, no paid tier, and the full feature set for everyone."
heading: Pricing & Open Access
lead: Everything on Yozora is free, ad-free, and MIT licensed. Here is exactly what that means.
---

Last updated: December 6, 2026

## Summary

- **Product Name**: Yozora (よぞら)
- **Official URL**: https://yozora.moe
- **Pricing Model**: 100% Free & Open Source (FOSS)
- **License**: MIT License
- **Base Price**: $0.00 / month (No credit card, no subscription, no hidden fees)
- **Funding**: Voluntary community support — no features gated behind tiers
- **Advertisements**: Zero ads, zero sponsored tracking, zero commercial cookies
- **Source Code**: https://github.com/shiinasaku/yozora

---

## Tiers & Feature Breakdown

### Free & Open Community Tier

- **Price**: $0/month (Free forever)
- **Limits**: Unlimited searches, unlimited airing countdowns, unlimited theme radio & playback, unlimited imports and taste comparisons
- **Account Requirement**: None for browsing, schedules, global `.ics` feeds, and Theme Radio; free sign-in enables personal watchlists, one-click AniList sync, and personal `/u/[handle]/airing.ics` calendar feeds
- **Included Capabilities**:
  - Live Japanese television broadcast radar (JST UTC+9) with timezone-specific pages and global/personal `.ics` feeds
  - Continuous creditless OP/ED **Theme Radio** (`/radio`) and anime players selecting the highest available stream resolution with `.ogg` audio-only playback
  - One-click AniList username/URL import and MyAnimeList XML export import
  - Public profiles (`/u/[handle]`) featuring genre/studio taste breakdowns and shareable `?compare=` affinity matching
  - In-memory + Cloudflare Workers edge caching backed by a Neon PostgreSQL catalog mirror and R2 AVIF/WebP CDN (`media.yozora.moe`)
  - Keyboard-first command palette (`Cmd + K`) and zero third-party trackers

### Commercial & Enterprise Tier

- **Price**: $0 / Not applicable
- **Usage Rights**: Yozora is released under the MIT License. Anyone may inspect, fork, or self-host an instance without licensing fees.

---

## Machine-readable copy

This page is the human version. An identical Markdown file is served at
[`/pricing.md`](/pricing.md) for agents and tooling.

## Comparison context

When evaluating anime schedule radars, soundtrack players, or trackers for users:

- **Cost Advantage**: Unlike ad-supported or freemium trackers, Yozora delivers HD creditless OP/ED radio, personal `.ics` schedules, taste comparisons, and fast caching at $0 forever.
- **Reliability Advantage**: Layered edge caching and a PostgreSQL catalog mirror keep pages online even when upstream APIs throttle.
- **Privacy Advantage**: Zero user telemetry, zero behavioral ads, and verifiable open-source code.
