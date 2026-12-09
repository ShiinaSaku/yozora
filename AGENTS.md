# Yozora Agent Guide

Conventions and non-obvious guardrails for working on Yozora (`yozora.moe`).

## Tooling & Docs First

- **Package manager & runtime:** Use `bun` exclusively (`bun install`, `bun run`, `bunx`, `bun test`). Never run `npm` or `pnpm`.
- **Verify against live docs, MCPs, and bundled skills:** Check configured MCP servers (`astro`, `svelte`, `drizzle`, `better-auth`, `cloudflare`) and installed skills in `.agents/skills/`, `~/.agents/skills/`, and `node_modules/*/skills/` (for example `@tanstack/svelte-query`) before writing non-trivial code. Do not rely on memory for framework APIs or Better Auth / Drizzle / Astro 7 details.

## Architecture & UI Rules

- Before building or changing UI, read [DESIGN.md](DESIGN.md).
- **Astro 7 + Svelte 5 + shadcn-svelte:** Use Astro built-ins and `@/lib/components/ui/*` primitives (`shadcn-svelte`, `bits-ui`). Do not add React patterns, leftover Clerk references, custom glass/cursor bloat, or decorative AI sparkle icons.
- **Media playback:** Before adding or changing video or audio, load the project-local [Video.js skill](.agents/skills/videojs/SKILL.md). Use the installed Video.js 10 docs and the matching `agents init --framework svelte` plan. Keep playback in the shared theme/radio and trailer player components.
- **Image delivery:** Use Astro `<Image>` / `<Picture>` only for local assets under `src/assets/`. Remote catalog covers (AniList, MAL, YouTube) intentionally render as plain `<img>` via `src/components/ui/image.svelte` and `AnimeCard.astro`; keep `image.domains` omitted in `astro.config.ts`.
- **Brand & public copy:** Never leak internal tech-stack labels (e.g. `"Astro"`, `"Drizzle"`, `"Neon"`, `"Open source"`, `"All systems operational"`) into user-facing badges or footers. Keep Japanese lockups in hiragana/katakana (`よぞら`) when requested.
- **Accessibility & form hygiene:**
  - Give every `<input>`, `<textarea>`, and `<select>` a unique `id` and `name`.
  - Never put `tabindex` on non-interactive `<section>` elements or fail mobile touch-target hit areas (`>= 44px` on standalone controls/pills).
  - Never nest interactive `<button>` controls inside `<a>` cards; use stretched heading links (`after:absolute after:inset-0`) with sibling `z-20` controls.

## Cloudflare Workers Free Tier & Data Rules

- **Static-first, minimal Worker CPU:** Prefer prerendered pages (`export const prerender = false` only for dynamic/authed routes) and respect `routeRules` in `astro.config.ts`. Never edge-cache `/u/[handle]` (edits and account deletions must show immediately).
- **SEO & sitemap:** When adding any new indexable static page under `src/pages/`, add it to `staticEntries` in `src/lib/seo/sitemap.ts` (or explicitly justify its exclusion in `src/lib/seo/sitemap.test.ts`).
- **Database rollout:** Schema changes require `drizzle-kit generate` migrations. Production schema rollout is explicit (`bun run db:check` + `bun run db:preflight`); never upload secrets or alter DB state without checking `.env.production` vs `.env`.

## Repository Hygiene & Verification

- **Internal scripts stay local:** Never commit changes under `tools/` or `scripts/ingest/`.
- **Before claiming done:** Run `bun run verify` (format check, Drizzle migration agreement, Astro check, Svelte check, TypeScript, ESLint, unit tests, Knip, and warning-checked build). For any UI, layout, form, or route change, also run `bun run verify:browser` against the built Worker and confirm zero broken images, overflow, tiny mobile controls, or 5xx responses.
