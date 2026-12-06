---
type: Concept
title: Live Airing Radar
description: Real-time broadcast countdowns synchronized with Tokyo JST (UTC+9) plus global and per-user watching .ics feeds.
resource: https://yozora.moe/airing
tags: [airing, broadcast, radar, jst, countdown, ics]
timestamp: 2026-12-06T00:00:00Z
---

# Live Airing Radar

The [Live Airing Radar](https://yozora.moe/airing) on Yozora tracks upcoming Japanese anime television broadcasts anchored to Tokyo JST (UTC+9), rendered cleanly in the visitor's local timezone or fixed regional routes (`/airing/:zone`).

## Key Capabilities

- **Tokyo JST Synchronization**: Broadcast timestamps are converted accurately across daylight saving boundaries and world timezones.
- **Global iCalendar Feed (`/airing.ics`)**: RFC 5545 feed of upcoming episodes for Apple Calendar and Google Calendar.
- **Personal Watching Feed (`/u/[handle]/airing.ics`)**: Dynamic RFC 5545 feed filtered exclusively to a public profile's active `Watching` and `Rewatching` series.
- **Resilient Availability**: Protected by [layered caching and PostgreSQL mirroring](dual-engine-failover.md).
- **Schema.org Integration**: Emits `BroadcastEvent` and `ItemList` structured JSON-LD markup.
