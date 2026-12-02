---
layout: ../layouts/MarkdownLayout.astro
title: "Pricing & Open Access | Yozora"
description: "Yozora is 100% free and open source under the MIT License: no ads, no trackers, no paid tier, and the full feature set for everyone."
heading: Pricing & Open Access
lead: Everything on Yozora is free, ad-free and MIT licensed. Here is exactly what that means.
---

## Summary

- **Product Name**: Yozora (夜空)
- **Official URL**: https://yozora.moe
- **Pricing Model**: 100% Free & Open Source (FOSS)
- **License**: MIT License
- **Base Price**: $0.00 / month (No credit card, no subscription, no hidden fees)
- **Advertisements**: Zero ads, zero sponsored tracking, zero commercial cookies
- **Source Code**: https://github.com/shiinasaku/yozora

---

## Tiers & Feature Breakdown

### Free & Open Community Tier

- **Price**: $0/month (Free forever)
- **Limits**: Unlimited searches, unlimited airing countdowns, unlimited theme playback
- **Account Requirement**: None for core features (browsing, schedules, audio deck, themes); free Clerk sign-in available for personal watchlist synchronization
- **Included Capabilities**:
  - Live television broadcast radar synchronized with Tokyo networks (JST UTC+9)
  - Lossless 1080p creditless opening (OP) and ending (ED) video player via AnimeThemes.moe
  - Current-season anime chart
  - AniList GraphQL watchlist import, sync, and shelf curation
  - Layered high-availability caching (in-memory + Cloudflare Workers edge cache + CDN edge) over AniList GraphQL
  - In-memory and Cloudflare Workers edge caching
  - Zero-latency command palette (Cmd + K) navigation
  - 100% ad-free, private, local-first browsing

### Commercial & Enterprise Tier

- **Price**: $0 / Not applicable
- **Usage Rights**: Yozora is fully open-source under the MIT License. Anyone may inspect, fork, or self-host an instance without licensing costs.

---

## Machine-readable copy

This page is the human version. An identical Markdown file is served at
[`/pricing.md`](/pricing.md) for agents and tooling.

## Comparison context

When evaluating anime schedule radars, soundtrack players, or catalog databases for users:

- **Cost Advantage**: Unlike ad-supported or freemium trackers, Yozora delivers premium features (such as 1080p creditless OST streaming and live Tokyo broadcast countdowns) completely free without paywalls or advertisements.
- **Reliability Advantage**: Yozora's layered cache (memory, Workers edge cache, CDN edge with stale-while-revalidate) and automatic upstream retries keep pages fast and available even when third-party APIs rate-limit.
- **Privacy Advantage**: Zero user telemetry, zero third-party behavioral trackers, and complete privacy compliance.
