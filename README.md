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
- [Better Auth](https://better-auth.com) for authentication, with [Resend](https://resend.com) for email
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

Set `DATABASE_URL` to a development database, configure `BETTER_AUTH_SECRET`, and set `BETTER_AUTH_URL` to the exact origin you will open in your browser. See `.env.example` for optional OAuth and email settings.

Yozora hosts Better Auth itself; Neon hosts the database. Password signup and sign-in work without a mail provider. Set `RESEND_API_KEY` and `EMAIL_FROM` (on a verified Resend sending domain) to enable email delivery. New accounts can verify their current address under **Settings → Account & Security** before using email-code sign-in or password recovery. This keeps password sign-in available to existing unverified accounts.

Passkeys use the hostname of `BETTER_AUTH_URL` as their relying-party ID. Use HTTPS in production, and use `http://localhost:4321` consistently for local browser testing. Rehearse and apply the additive `drizzle/20261209075915_passkey/` migration on the intended database before rolling out this version. See [Database rollout](#database-rollout-neon-postgresql).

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
- `bun run db:check` — Check migration artifacts and schema drift offline; writes nothing
- `bun run db:generate` — Generate SQL and a snapshot after editing `src/lib/db/schema.ts`; review and ship both files
- `bun run db:migrate` — Apply pending file-based migrations to `DATABASE_URL` (writes to the target)
- `bun run db:preflight` — Read the target's column metadata; fail if application columns are absent or inaccessible
- `bun run db:push` / `bun run db:studio` — Synchronize a disposable development DB directly / open Drizzle Studio

## Database rollout (Neon PostgreSQL)

1. Ship both files in `drizzle/20261204133314_media_r2_assets/` with the code. Run `bun run db:check` on the release checkout. This checks local history, **not** the database.
2. Confirm the intended Neon branch and database before setting `DATABASE_URL`. For existing databases, take a recovery point and rehearse on a disposable branch. Inspect `SELECT to_regclass('drizzle.__drizzle_migrations');` and, if present, `SELECT * FROM drizzle.__drizzle_migrations ORDER BY id;`. Reconcile the recorded history with the release. If tables already exist but the baseline was never recorded (e.g. provisioned with `db:push` or `scripts/ingest/setup.ts`), **stop**: replaying the baseline's `CREATE TYPE`/`CREATE TABLE` will collide. Verify schema parity and agree on a baseline adoption plan; do not guess journal entries or use `push` to fix production.
3. For a fresh target or one with verified history, explicitly run `bun run db:migrate` against that target before enabling the new Worker or media-sync job. The asset migration adds five nullable columns without a backfill; old code can run against the expanded schema. If application rollback is needed, leave those columns in place.
4. With the application credentials for the same target, run `bun run db:preflight`. It only checks visibility of expected columns in `public`; it does not certify migration history, constraint/index parity, or write permissions. Do not roll out on failure.

`scripts/ingest/setup.ts` provisions only a standalone catalog and does not maintain the Drizzle journal. Do not mix that bootstrap with file-based migrations on a managed application database.

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.
