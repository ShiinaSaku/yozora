---
title: "Spotlight Refinement, Strict Schema & Edge Bot Defense"
description: "A roundup of recent polish across Yozora: accessibility fixes on the spotlight hero, clean structured data for search engines, and edge security rules."
pubDate: 2026-12-04
updatedDate: 2026-12-06
category: "Releases"
accent: "#f59e0b"
author:
  name: "Saku Shiina"
  role: "Product & Design"
  handle: "@SakuShiina"
  avatar: "https://shiina.xyz/avatar.png"
highlights:
  - "Eliminated overlapping small touch targets on the Spotlight Hero poster deck"
  - "Added Dataset licensing and trailer VideoObject metadata"
  - "Enabled Cloudflare Bot Fight Mode, WAF scanner filtering, and API burst protection"
---

Great interfaces come from sweating the invisible details—touch geometry, keyboard flow, semantic HTML, and defense-in-depth at the network edge. Here is what shipped across Yozora over the last few builds.

## Tactile & Accessible Spotlight Navigation

Our fanned poster deck gives trending titles visual depth on first paint, but stacked interactive preview buttons behind the front card created cramped `<24px` exposed touch regions on phones.

We converted those background preview cards into purely decorative layered frames with crisp AVIF/WebP sources, keeping touch swiping, keyboard arrows, and spacious circular pagination targets (`44px` hit areas on coarse pointers) clean and unobstructed.

## Cleaner HTML, Font Preloading & Schema Hygiene

- **Zero stray template comments:** Build HTML now emits only the compact MIT license header outside interactive Svelte hydration islands.
- **AVIF-matched hero preloads:** Non-CORS preconnects and `type="image/avif"` preload hints prevent browsers from double-downloading JPEGs before `<picture>` selects AVIF.
- **Structured data:** `Dataset` now advertises its MIT license, and trailer `VideoObject` entries sanitize upstream whitespace. Upload dates are omitted because AniList does not provide them.

## Always-On Edge Protection

To keep our free-tier origin protected from scrapers without blocking legitimate browsers or search crawlers, Cloudflare **Bot Fight Mode**, scanner blocking rules, and per-IP API rate limits are now active on `yozora.moe`.
