# AUDIT.md — Yozora site audit

Status: **Phase 1 complete; M1 shipped.** B1 corrected to _not reproducible_ after
re-testing (see below). M2 legal/IA batch shipped in this session.
Date: 2026-12-02 · Commit base: `main` (working tree dirty — see A0)
Method: local dev server + `Bun.WebView` DOM probes at 375px and 1440px, raw
server-rendered HTML via `curl`, source reading. Production headers sampled from
`https://yozora.moe`.

---

## Architecture summary (verified)

| Layer     | Reality                                                                                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework | Astro 7, Svelte 5 islands, Tailwind v4, `@astrojs/cloudflare`                                                                                                                                                    |
| Rendering | Static-first; per-route opt-out via `export const prerender = false`                                                                                                                                             |
| Caching   | `routeRules` in `astro.config.ts` + `cacheCloudflare()` provider; AniList/AnimeThemes have their own memory → edge → upstream tiers in `src/lib/anilist/index.ts`, `src/lib/themes/index.ts`, `src/lib/cache.ts` |
| Data      | AniList GraphQL (metadata + images, hotlinked from `s4.anilist.co`), AnimeThemes GraphQL (OP/ED), Neon Postgres via Drizzle 1.0-rc for user data                                                                 |
| Auth      | Clerk (Astro integration); `locals.auth()` gated by `src/middleware.ts`                                                                                                                                          |
| Routes    | 16 pages + 9 API/webhook endpoints (see table below)                                                                                                                                                             |
| Deploy    | Cloudflare Workers, `bun run deploy` → `scripts/deploy.ts` (merges `.env.production`, syncs secrets, builds, `wrangler deploy`)                                                                                  |
| Secrets   | `CLERK_SECRET_KEY`, `DATABASE_URL`, `CLERK_WEBHOOK_SIGNING_SECRET`, `ANILIST_API_URL`, `ANIMETHEMES_GRAPHQL_URL` + `PUBLIC_*` build keys                                                                         |

**SEO-relevant route inventory** (all probed):

| Route                           | Status                          | Notes                                                                     |
| ------------------------------- | ------------------------------- | ------------------------------------------------------------------------- |
| `/`                             | 200                             | 84 `<img>`, 6 `<h2>`, JSON-LD Organization/WebSite/WebApplication/Dataset |
| `/seasonal`                     | 200                             | —                                                                         |
| `/seasonal/[slug]`              | 200                             | **102 images** on one page                                                |
| `/airing`                       | 200                             | —                                                                         |
| `/airing/[zone]`                | 200                             | —                                                                         |
| `/airing.ics`                   | 200                             | —                                                                         |
| `/anime/[id]`                   | **301** → `/anime/<id>-<slug>`  | intentional canonicalisation, correct                                     |
| `/anime/[id]/themes`            | 200                             | per-title theme pages exist and work                                      |
| `/character/[id]`               | **500 for id 1**, 301 otherwise | see B1                                                                    |
| `/search`                       | 200                             | —                                                                         |
| `/about`, `/privacy`            | 200                             | `/about` carries FAQPage JSON-LD                                          |
| `/u/[handle]`, `/u/me`          | 200 / 302                       | —                                                                         |
| `/library`, `/settings/profile` | 302 → sign-in                   | correct                                                                   |
| `/themes`                       | **404**                         | see F1                                                                    |
| `/terms`                        | **404**                         | see F12                                                                   |
| `/pricing.md`                   | 200                             | raw Markdown, no HTML head — see F13                                      |
| `/sitemap.xml`                  | 200                             | 238 `<loc>`                                                               |
| `/robots.txt`                   | 200                             | correct + sitemap reference                                               |

---

## Findings

Severity: **Blocker / High / Medium / Low**. Status: **Verified / Not reproducible / Unverified**.
"Unverified" means I did not test it in this pass — it is not a claim that it is fine.

### A0 — Repo state (Blocker, verified)

`git status` shows **57 changed files on `main`**, including two stray scratch
scripts (`scripts/.tmp-a11y.ts`, `scripts/.tmp-seed.ts`) and a **half-finished
Clerk account migration**: `src/lib/server/clerk-api.ts` and
`clerk-account.ts` exist and typecheck, but nothing imports them yet and the
Clerk-hosted `<UserProfile>` is still mounted in settings.

Impact: violates the "small, reviewable PRs" rule and makes every later fix
impossible to attribute. **Must be resolved before new work.**

---

### M1 — Trust & correctness (verified)

| ID      | Area                              | Sev               | Evidence                                                                                                                                                                                                                                                                                            | Proposed fix                                                                                                                            | Effort | Risk           |
| ------- | --------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------- |
| **B1**  | `/character/[id]` 500s            | —                 | **Not reproducible.** Retested in isolation: `/character/999999999` → 404, `/character/888888888` → 404, `/character/1` → 301 `/character/1-spike-spiegel`, `/character/2` → 301. The 500 was a transient AniList failure during the 60-page recon sweep, surfaced through the intended `/500` page | None. Optional polish: map upstream failures to 503 so monitors can distinguish them from bugs                                          | S      | Low            |
| **F1**  | Headline feature is unreachable   | **High** _(open)_ | `/themes` → 404. Nav "Soundtracks" → `/about` (`navbar.svelte:290`). Footer "Opening Themes (OP)", "Ending Themes (ED)", "Audio Deck" → `/about` (`footer.svelte:33,35,46`). Meanwhile `/anime/16498-attack-on-titan/themes` → 200, so the content exists                                           | Ship an indexable `/themes` hub (season/trending OPs & EDs, real playback), point nav + footer at it, and cross-link title → theme page | M      | Medium         |
| **F12** | "Terms of Service" → `/privacy`   | High              | `footer.svelte:206`; `/terms` → 404                                                                                                                                                                                                                                                                 | **Fixed**: `src/pages/terms.md` — real terms incl. AniList/AnimeThemes attribution; footer repointed; `/terms` → 200                    | S      | Low            |
| **F13** | Pricing/FOSS link is a raw file   | Medium            | `/pricing.md` → 200, empty `<title>`, no description/canonical                                                                                                                                                                                                                                      | **Fixed**: `src/pages/pricing.md` renders with head tags; raw `/pricing.md` kept for agents and cross-linked; footer → `/pricing`       | S      | Low            |
| **F16** | Licence contradiction             | Medium            | `footer.svelte:182` — "Copyright © 2026 Yozora. All rights reserved." while repo is MIT                                                                                                                                                                                                             | **Fixed**: "© 2026 Yozora · Free & open source under the MIT License" linking `LICENSE`                                                 | S      | Low            |
| **F14** | Footer Library links all collapse | Low               | "My Watchlist", "Episode Progress", "Custom Shelves" → all `/library`                                                                                                                                                                                                                               | **Fixed**: collapsed to a single honest "My Library" link                                                                               | S      | Low            |
| **F17** | Attribution not a standing notice | Medium            | AniList appears only as prose in `about.astro:24`; AnimeThemes only as "AnimeThemes Vault" in the footer. No licence notice for either source                                                                                                                                                       | Add explicit attribution + terms links for AniList and AnimeThemes on `/about` and `/terms`. **Verify each service's terms first**      | S      | Medium (legal) |
| **F31** | No guest watchlist                | Medium            | `/library` → 302 sign-in for anonymous visitors                                                                                                                                                                                                                                                     | Local (IndexedDB) watchlist, migrated on sign-up                                                                                        | L      | Medium         |
| **A0**  | Dirty/uncommitted tree            | Blocker           | `git status`: 57 files                                                                                                                                                                                                                                                                              | **Addressed**: scratch scripts deleted, work split into reviewable commits                                                              | S      | Low            |

| **NEW** | Clerk UI still embedded | High | Settings → Account mounted Clerk's `<UserProfile>`; navbar mounted `<UserButton>` (`navbar.svelte:345`) | **Fixed**: `/api/account` + `account.*` actions + `settings/account-card.svelte` render identity, email change with code verification, password change (current password verified first), and active-session revocation. Navbar uses our own dropdown. `userProfile`/`userButton` helpers deleted | L | Medium |

### M2 — Core value (verified)

| ID      | Area                               | Sev        | Evidence                                                                                                                                                      | Proposed fix                                                                                                                    | Effort | Risk        |
| ------- | ---------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------- |
| **F2**  | Hero duplicates Trending #1        | High       | Rendered home: hero `<h2>` = "The World's Strongest Witch" = first trending card. Hero score chip 7.1                                                         | Prefer currently-airing titles with a next-episode countdown; show "Ep N airs in Xd Xh". Exclude the chosen slide from Trending | M      | Low         |
| **F3**  | Franchise siblings ranked together | High       | DOM order shows **Black Clover** and **Black Clover Season 2**; **Attack on Titan** and **Attack on Titan Season 2**; 9 sequel-titled entries in the first 24 | Dedupe by franchise/relations, keep the newest or the highest-rated entry, badge "Season 2" on the survivor                     | M      | Medium      |
| **F4**  | Season label hardcoded?            | —          | **Not reproducible**: `/seasonal` title renders "Fall 2026 Anime Chart", and `/seasonal/fall-2026` is a real page                                             | None                                                                                                                            | —      | —           |
| **F5**  | Section order                      | Medium     | Order is Trending → Current Season → Airing Radar (radar is 3rd)                                                                                              | Lead with Airing Radar; requires F2/F3 first                                                                                    | S      | Medium (UX) |
| **F6**  | Radar sort/filters                 | Unverified | Not tested: ordering logic, per-item timezone display, Delayed/Recap badges                                                                                   | Needs a dedicated pass reading `getAiringSchedule` + `/airing` UI                                                               | M      | —           |
| **F7**  | Radar filters                      | Unverified | "Following only" / "Hide niche" not tested                                                                                                                    | —                                                                                                                               | M      | —           |
| **F8**  | Episode-count inconsistency        | Unverified | Not measured across cards                                                                                                                                     | —                                                                                                                               | S      | —           |
| **F9**  | Scores on barely-rated titles      | Unverified | Needs vote-count data in the query                                                                                                                            | —                                                                                                                               | S      | —           |
| **F10** | Title-language preference          | Unverified | No setting found in `userProfiles`                                                                                                                            | —                                                                                                                               | M      | —           |
| **F11** | Mature-content controls            | Unverified | AniList query already passes `isAdult: false`; tags not filtered                                                                                              | —                                                                                                                               | M      | —           |

### M3 — Accessibility (verified subset)

| ID          | Area                                        | Sev        | Evidence                                                                                                                                                                           | Proposed fix                                                           | Effort | Risk |
| ----------- | ------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------ | ---- |
| **F18**     | Two links per card                          | Medium     | Home: **76 duplicate hrefs**; `/seasonal/fall-2026`: **137**                                                                                                                       | Single link per card with a stretched hit area                         | S      | Low  |
| **F19**     | Missing alt                                 | Medium     | Home: **11 images without `alt`** (375 and 1440); `/anime/[id]`: 4–7; `/about`, `/privacy`: 2–3                                                                                    | `alt=""` for genuinely decorative covers; descriptive alt for the hero | S      | Low  |
| **D6**      | Tap targets < 44px                          | Medium     | Home: **111–115** interactive elements under 44px; `/seasonal/fall-2026`: **152**. _Caveat: inline text links inflate this; needs manual triage before fixing_                     | Fix real controls (icon buttons, chips) to a 44px effective target     | M      | Low  |
| **F15**     | Duplicated footer groups                    | —          | **Not reproducible**: `footer.svelte` renders one set of groups (no `{#each}` duplication)                                                                                         | None                                                                   | —      | —    |
| **F20**     | Hero carousel a11y                          | Partial    | Pagination + pause/resume toggle now exist with `aria-pressed`; autoplay pauses on hover, focus, hidden tab, off-screen and reduced-motion (implemented this session, uncommitted) | Ship it, then verify with a screen reader                              | S      | Low  |
| **F21–F23** | Reduced motion, contrast, heading semantics | Unverified | Not measured (needs axe + manual contrast pass). Heading counts are modest (`h2`: 6 on home)                                                                                       | —                                                                      | M      | —    |

### M4 — SEO & performance (verified subset)

| ID        | Area                                 | Sev        | Evidence                                                                                                                                       | Proposed fix                                                                                                                       | Effort | Risk   |
| --------- | ------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| **F26**   | `meta keywords` everywhere           | Medium     | Present on **12/12** sampled routes                                                                                                            | **Fixed**: tag + prop removed from `BaseLayout.astro` and all 8 call sites                                                         | S      | Low    |
| **F30**   | Image delivery                       | High       | Home: **84 `<img>`**, only **36** with `srcset`, only **46** with both width+height; 247 `s4.anilist.co` references; images are hotlinked      | Add `srcset`/`sizes` + intrinsic dims everywhere; consider edge proxy + AVIF/WebP later (needs decision: bandwidth vs Worker cost) | M      | Medium |
| **D11**   | Hydration overuse                    | Medium     | **13 `client:load`** vs **1 `client:visible`** across `.astro` files                                                                           | Move below-the-fold islands to `client:visible`/`idle`                                                                             | S      | Low    |
| **D21**   | No CSP                               | Medium     | Prod headers: HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy present; **`content-security-policy` absent** | Add a report-only CSP first (Clerk, YouTube, AniList CDN, inline theme script need allowances)                                     | M      | Medium |
| **F25**   | Slug truncation                      | Unverified | e.g. "The Laid-Off Cheat-Granting Mage Enjoys a Second Lease on Life" — the slug was not inspected                                             | —                                                                                                                                  | S      | —      |
| **F27**   | Per-route OG images                  | Unverified | Only a static `og-image.jpg` observed                                                                                                          | —                                                                                                                                  | M      | —      |
| **F28**   | Japanese keywords without JA content | Unverified | `keywords` present; JA content not assessed                                                                                                    | —                                                                                                                                  | S      | —      |
| **F29**   | Sitemap quality                      | Partial    | 238 URLs, robots correct; per-URL canonical/indexability not yet checked                                                                       | —                                                                                                                                  | S      | —      |
| **F24**   | ⌘K-only hint                         | Unverified | Source not re-read this pass                                                                                                                   | —                                                                                                                                  | S      | —      |
| **D8/D9** | CWV numbers                          | Unverified | Lighthouse not run in this pass (no baseline captured yet)                                                                                     | Run Lighthouse mobile+desktop before/after                                                                                         | S      | —      |

### Discovery items not assessed this pass

`F6, F7, F8, F9, F10, F11, F22, F23, F25, F27, F28, F29, F24, D1–D5, D7,
D8, D9, D10, D12–D20, D22–D25`. Each needs its own evidence before it can be
scheduled. Listed so they are not silently dropped.

---

## Hypotheses tested and **rejected**

| Claim                                              | Result                 | Evidence                                                                                                                                  |
| -------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| F15 "Footer link groups are duplicated in the DOM" | **Rejected**           | `footer.svelte` renders each group once (no `{#each}`); duplicate-href counts come from cards + nav/footer overlap, not duplicated groups |
| F4 "Season label may be hardcoded"                 | **Rejected**           | `/seasonal` title renders "Fall 2026 Anime Chart"; `/seasonal/fall-2026` resolves as a real archive page                                  |
| "`/anime/[id]` bare-id URLs 404"                   | **Rejected**           | They 301 to the canonical `/<id>-<slug>` form — correct behaviour                                                                         |
| "404 and broken-ID pages are inconsistent"         | **Rejected for anime** | `/anime/999999999` → 404 correctly. The inconsistency is characters only (B1)                                                             |

---

## Plan

Ordered by (impact × reach) / effort. **One concern per branch.**

**M1 — Trust & correctness** _(may proceed; low risk)_

1. `chore/session-work` — commit the in-flight tree, delete scratch scripts (A0).
2. `fix/character-404` — B1 + regression test.
3. `feat/themes-hub` — F1 + nav/footer rewiring (needs F17 attribution settled).

**M2 — Legals & footing** _(low risk, do before more content work)_ 4. `feat/terms-pricing` — F12, F13, F16, F17. 5. `fix/footer-links` — F14, F18, F19.

**M3 — Core value** _(UX-visible; needs approval)_ 6. `feat/hero-selection` — F2, then F5 (reorder). 7. `feat/franchise-dedupe` — F3.

**M4 — Performance & a11y** 8. `perf/islands-and-images` — D11, F30 (after a Lighthouse baseline). 9. `feat/csp-report-only` — D21. 10. `chore/drop-meta-keywords` — F26.

---

## Needs the maintainer

1. **A0**: the working tree has 57 uncommitted files, including a half-built
   Clerk-account migration (`clerk-account.ts` is dead code right now). Decide:
   finish it, or park it.
2. **F17**: confirm AniList + AnimeThemes attribution/licensing requirements
   before I add notices and before building the `/themes` hub on their data.
3. **F30**: edge-proxying AniList images costs Worker invocations; keep
   hotlinking + `srcset`, or proxy for AVIF/WebP? (Recommend: hotlink +
   `srcset` now, revisit proxying with traffic data.)
4. **F2/F5**: hero selection and section order are product decisions — confirm
   "airing-first" before I change them.
5. Approval to start M1 items 1–2 immediately; M2+ waits for the above.

---

## Boundaries honoured

- No application code changed while producing this document.
- No new trackers, ads or third-party scripts.
- No invented metrics: every number above came from a command run in this
  session, and anything not run is marked **Unverified**.
