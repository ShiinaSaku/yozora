---
type: Concept
title: Creditless Theme Player & Radio
description: Highest-resolution creditless anime openings and endings across anime detail pages and continuous /radio stations.
resource: https://yozora.moe/radio
tags: [soundtracks, ost, themes, op, ed, radio, animethemes]
timestamp: 2026-12-06T00:00:00Z
---

# Creditless Theme Player & Radio

Yozora integrates with the [AnimeThemes.moe](https://animethemes.moe) GraphQL archive to stream clean anime opening (OP), ending (ED), and insert (IN) themes on individual anime pages and nonstop stations at `/radio`.

## Capabilities

- **Continuous Radio Stations (`/radio`)**: Round-robin queues across Seasonal Hits, Trending Now, Top Classics, and signed-in My Library mixes with OP/ED filters and shuffle.
- **Highest Resolution Selection**: Automatically ranks all available entry versions and picks the highest resolution (`2160p > 1440p > 1080p > 800p > 720p`), preferring creditless (`nc`) and unsubbed variants on ties.
- **Audio-Only Streaming Mode**: Streams compact `.ogg` Opus tracks (~2.5 MB) with album art and OS Media Session lock-screen controls to eliminate video buffering on constrained connections.
- **Rich Schema**: Emits Schema.org `MusicPlaylist`, `MusicRecording`, and `VideoObject` metadata.
