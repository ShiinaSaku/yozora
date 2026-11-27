<div align="center">

# Yozora

**The modern anime discovery engine, broadcast radar, and theme song player.**

[Live Application](https://yozora.moe) · [Report Bug](https://github.com/shiinasaku/yozora/issues) · [Feature Request](https://github.com/shiinasaku/yozora/issues)

<br />

<img src="./public/preview.png" alt="Yozora Interface Preview" width="100%" />

</div>

---

## Overview

Yozora is a fast, modern anime web platform designed for discovering seasonal releases, tracking live television broadcast countdowns, listening to creditless opening and ending themes, and organizing personal watchlists.

## Features

- **Live Airing Radar**: Real-time episode countdowns synchronized with Japanese television broadcast schedules.
- **Theme Player**: 1080p creditless anime openings and endings with scrubbable seeking, playback speed, picture-in-picture, fullscreen, keyboard shortcuts, and an audio-only vinyl mode.
- **Seasonal Catalog**: Browse current and upcoming anime seasons with instant genre, score, and format filters.
- **Personal Watchlist**: Track watching progress, organize status shelves, and curate your profile.
- **Command Palette**: Instant keyboard-driven navigation and media search with `Cmd + K`.
- **Edge-first rendering**: Prerendered where possible, on-demand rendered and CDN-cached where it matters.

## Tech Stack

- [Astro](https://astro.build) 7 with [Svelte 5](https://svelte.dev) islands on Cloudflare Workers
- [Tailwind CSS](https://tailwindcss.com) v4
- [bits-ui](https://bits-ui.com) primitives with [shadcn-svelte](https://shadcn-svelte.com)-style components and [tailwind-variants](https://tailwind-variants.org)
- [Clerk](https://clerk.com) for authentication
- [Drizzle ORM](https://orm.drizzle.team) on Neon Postgres
- [AniList](https://anilist.co) and [AnimeThemes](https://animethemes.moe) GraphQL APIs via [gql.tada](https://gql-tada.0no.co)
- [Comark](https://comark.dev) for Markdown rendering
- [Bun](https://bun.sh) as the package manager, test runner and build entry point

## Getting Started

### Prerequisites

- Bun (v1.4 or higher)

### Setup

1. Clone the repository:

```bash
git clone https://github.com/shiinasaku/yozora.git
cd yozora
```

2. Install dependencies:

```bash
bun install
```

3. Configure environment variables:

```bash
cp .env.example .env
```

Then fill in the Clerk keys, the Neon `DATABASE_URL`, and the Clerk webhook signing secret. See `.env.example` for the full list.

4. Start the development server:

```bash
bun run dev
```

Open [http://localhost:4321](http://localhost:4321) in your browser.

## Scripts

- `bun run dev` — Start the local development server
- `bun run build` — Build the production bundle and typecheck it
- `bun run preview` — Preview the production Worker locally with Wrangler
- `bun run check` — Astro + Svelte + TypeScript diagnostics for every page and island
- `bun run check:svelte` — Standalone `svelte-check` pass
- `bun run typecheck` — `tsc --noEmit`
- `bun run lint` — ESLint (Astro, Svelte and TypeScript rules)
- `bun run test` — Unit tests with `bun test`
- `bun run verify` — Everything above except the full build, in one shot
- `bun run format` / `bun run format:check` — Prettier write / check
- `bun run graphql:schema` — Refresh the committed GraphQL schema snapshots from the live endpoints (AniList + AnimeThemes with User-Agent header)
- `bun run graphql:env` — Regenerate gql.tada schema typings from the snapshots (`schema.graphql`, `schemas/animethemes.graphql`)
- `bun run graphql:doctor` — Verify gql.tada configuration against the committed schemas
- `bun run db:push` / `bun run db:studio` — Apply the Drizzle schema / open Drizzle Studio

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
