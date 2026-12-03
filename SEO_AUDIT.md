# SEO_AUDIT.md — Yozora

Status: **Phase 1 partial — GSC-dependent analysis pending data.** No code changed.
Date: 2026-12-02 · Live version `74077270`
Method: local dev server + `Bun.WebView` DOM probes, server-rendered HTML via
`curl`, and live SERP sampling via `firecrawl search`.

## Data gaps (blocking 1.1)

| Input                                                               | Status                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| Search Console Performance export (queries/pages/countries/devices) | **NOT PROVIDED**                                        |
| Search Console Pages → Indexing                                     | **NOT PROVIDED**                                        |
| Search Console Core Web Vitals                                      | **NOT PROVIDED**                                        |
| Search Console Links report                                         | **NOT PROVIDED**                                        |
| Analytics                                                           | none installed (and none may be added without approval) |

Consequence: every statement about impressions, CTR, average position, indexing
coverage and referring domains below is marked **pending data**. What follows is
crawl-based and SERP-based evidence only.

Caveat on SERP data: `firecrawl search` is an independent web index, **not**
Google. Result sets correlate but are not identical. Treat the tables as
"who exists in this space", not as measured rankings.

---

## Executive summary — the three bottlenecks, ranked

**1. The site is a mirror, not a value-add (dominant).**
238 sitemap URLs, and the largest page type — title pages — reproduces AniList's
synopsis and scores. Yozora is competing with LiveChart, MyAnimeList, AniList and
Crunchyroll on their own data for their own head terms, with none of their
authority. Evidence: `/anime/16498-attack-on-titan` = 582 words, of which the
substantive text is the AniList synopsis; JSON-LD `TVSeries` and FAQPage are
present but the _prose_ adds nothing a competitor doesn't already have.
Class of problem per the brief: **shown deep / not shown at all** — a relevance
and authority gap, not a snippet gap. Titles/descriptions cannot fix this.

**2. The one differentiated asset is under-built and internally orphaned.**
Per-show OP/ED pages exist (`/anime/<id>-<slug>/themes`, in the sitemap), and they
are the only content nobody else structures well. But:

- **No hub.** `/themes` → 404. Nav "Soundtracks" and all three footer
  soundtrack links point at `/about`.
- **One inbound internal link site-wide** (`anime-detail-client.svelte:83`).
- **Thin.** AoT theme page = 293 visible words.
- **Franchise-fragmented.** It reports "2 openings · 2 endings · All 4 theme
  songs" because AniList id 16498 is _season 1 only_, while the query the SERP
  rewards is franchise-level ("attack on titan openings and endings list").
- **No `VideoObject` schema** for the creditless videos.

**3. Page weight and crawl cost.**
`/seasonal/fall-2026` serves **996 KB of HTML and 202 `<img>` elements** (measured:
`size_download=956798`, `html.count('<img') == 202`). Home ships 84 images with
only 36 carrying `srcset`. 13 islands hydrate with `client:load`. Field CWV is
unknown (pending data), but this is a mobile-ranking risk by construction.

**What is NOT wrong** (so effort is not wasted there): canonicalisation, 301
handling, 404 handling, robots.txt, sitemap validity, brand schema, and
server-side rendered content. See "Rejected hypotheses".

---

## 1.1 Search Console — pending data

| Segment                      | Queries | Impressions | Clicks  | CTR     | Avg pos |
| ---------------------------- | ------- | ----------- | ------- | ------- | ------- |
| BRAND                        | pending | pending     | pending | pending | pending |
| TITLE                        | pending | …           | …       | …       | …       |
| THEMES                       | pending | …           | …       | …       | …       |
| SCHEDULE/COUNTDOWN           | pending | …           | …       | …       | …       |
| GENERIC                      | pending | …           | …       | …       | …       |
| Striking distance (pos 8–30) | pending | —           | —       | —       | —       |

The classification of the core problem (not shown / shown deep / page 2 / page 1
no clicks) **cannot be stated without this export**. What can be said from the
crawl: the site's differentiated content is thin and internally unlinked, which
is a plausible cause of "shown deep" regardless of the export.

---

## 1.2 SERP reality check (sampled 2026-12-02)

| Query                                         | Who ranks                                                                          | Page type               | Yozora could win?                                                                                |
| --------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------ |
| anime airing today schedule                   | animeschedule.net, livechart.me, anichart.net                                      | dedicated schedule apps | **No** — established, linked, purpose-built                                                      |
| anime airing schedule countdown               | animecountdown.com, livechart.me, crunchyroll                                      | schedule app            | **No**                                                                                           |
| anime airing schedule in india ist            | animeschedule.net, livechart.me, anichart.net, MAL                                 | schedule app            | **No** — same incumbents, timezone pages are a feature of theirs, not a query class of their own |
| anime airing this week                        | animeschedule.net, MAL, livechart, crunchyroll                                     | schedule app            | **No**                                                                                           |
| fall 2026 anime chart                         | livechart.me, anime-planet, MAL, anichart, animeschedule                           | season chart            | **No** — five authorities on the same data                                                       |
| **anime opening and ending database**         | **themes.moe, animethemes.moe**, reddit, MAL stacks, Spotify                       | theme index             | **No** — these are our own upstream                                                              |
| **creditless anime openings**                 | **YouTube playlists, Reddit (r/animepiracy), anitousen.com, X account, MAL forum** | _no authoritative page_ | **YES** — fragmented, forum/YouTube-grade results                                                |
| **attack on titan openings and endings list** | **Reddit thread, YouTube ×3, SoundCloud set, a blog listicle**                     | _no structured page_    | **YES** — nobody ships a clean per-show OP/ED page                                               |

**Read:** every schedule and season head term is owned by sites whose entire
product is that page, on the same upstream data. The two winnable rows are both
**per-show theme** queries, where the competition is user-generated.

Opportunity also exists in the long tail this implies but which I did not sample
(per-show `<show> op`/`op 1 song name`/`ost list`, ≈ hundreds of titles), and in
a `/themes` hub that can rank for "creditless openings" style intent once it has
real content.

---

## 1.3 Technical / on-page crawl (13 routes)

| Route                          | Title len | Desc len | H1  | H2  | Words       | Int. links | Robots      | OG img | JSON-LD                                        |
| ------------------------------ | --------- | -------- | --- | --- | ----------- | ---------- | ----------- | ------ | ---------------------------------------------- |
| `/`                            | 55        | 130      | 1   | 6   | 682         | 114/48     | index       | static | WebSite, Organization, WebApplication, Dataset |
| `/seasonal`                    | 58        | 169      | 1   | 2   | 421         | 97/57      | index       | static | + ItemList, BreadcrumbList                     |
| `/seasonal/fall-2026`          | —         | —        | —   | —   | —           | —          | index       | —      | — (probe timeout; see note)                    |
| `/airing`                      | 52        | 125      | 1   | 2   | 549         | 77/54      | index       | static | + ItemList, BreadcrumbList                     |
| `/airing/ist`                  | 63        | 135      | 1   | 4   | 957         | 113/80     | index       | static | + ItemList, BreadcrumbList                     |
| `/anime/16498-attack-on-titan` | 49        | 155      | 1   | 5   | 582         | 73/36      | index       | static | + TVSeries, FAQPage                            |
| `…/themes`                     | **88**    | **289**  | 1   | 1   | **144–293** | 37/12      | index       | static | + MusicPlaylist                                |
| `/search?q=`                   | 43        | 78       | 1   | 1   | 119         | 45/18      | **noindex** | static | —                                              |
| `/about`                       | 57        | 113      | 1   | 3   | 458         | 34/11      | index       | static | + FAQPage                                      |
| `/terms`                       | 39        | 152      | 1   | 8   | 510         | 32/11      | index       | static | —                                              |
| `/pricing`                     | 30        | 132      | 1   | 4   | 304         | 33/11      | index       | static | —                                              |
| `/character/1-spike-spiegel`   | 58        | 155      | 1   | 2   | 286         | 38/14      | index       | static | + Person, FAQPage                              |

`int` = internal links / unique internal targets.

**Note on `/seasonal/fall-2026`:** the DOM probe returned zeros, which I first
recorded as a defect. Verified via `curl`: **HTTP 200, correct title, 996 KB HTML,
202 images**. The probe timed out because the page is that heavy. Recorded as a
weight finding, not a rendering bug — and a caution that heavy pages are also
slow for crawlers.

### Findings

| ID  | Finding                                              | Evidence                                                                    | Severity | Fix                                                                                                        | Owner         |
| --- | ---------------------------------------------------- | --------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- | ------------- |
| S1  | Theme page title overruns SERP truncation (88 chars) | `…/themes` title len 88                                                     | High     | Retarget template to ≤ 60 chars: "Attack on Titan OP & ED List (Songs, Artists)"                           | agent         |
| S2  | Theme pages are thin                                 | 144–293 words; one `H2` ("Track list")                                      | High     | Add per-theme rows: sequence, song, artist, episodes covered, watch link; franchise context; related shows | agent         |
| S3  | No theme hub, nav/footer point at `/about`           | `/themes` → 404; `navbar.svelte` + `footer.svelte`                          | High     | Ship `/themes` (season-scoped OP/ED index) and rewire nav + footer                                         | agent         |
| S4  | Theme pages are franchise-fragmented                 | AoT page: "2 openings · 2 endings · All 4 theme songs" (AniList 16498 = S1) | High     | Group a franchise's themes on the primary entry and cross-link seasons                                     | agent         |
| S5  | Theme pages have one internal link site-wide         | `grep /themes` → only `anime-detail-client.svelte:83`                       | High     | Link from title pages, season pages, home rail, hub                                                        | agent         |
| S6  | No `VideoObject` for creditless videos               | JSON-LD set on `…/themes` = MusicPlaylist only                              | Medium   | Add `VideoObject` per available video (needs rights check)                                                 | agent + owner |
| S7  | One static OG image for every page                   | all routes report the same `og:image`                                       | Medium   | Dynamic OG per title/theme page                                                                            | agent         |
| S8  | Season archive weight                                | 996 KB HTML, 202 images                                                     | High     | Paginate/virtualise the archive; `srcset`; lazy-load below fold                                            | agent         |
| S9  | Most images lack `srcset`                            | home: 84 imgs, 36 with `srcset`                                             | Medium   | Emit `srcset`+`sizes` for all AniList art                                                                  | agent         |
| S10 | 13 `client:load` islands vs 1 `client:visible`       | `grep -o "client:[a-z]*"`                                                   | Medium   | Move below-fold islands to `client:visible`                                                                | agent         |
| S11 | Description lengths vary past truncation             | `/seasonal` 169, `…/themes` 289                                             | Low      | Cap at ~155 chars in templates                                                                             | agent         |
| S12 | Title pages add no original prose                    | `/anime/...` 582 words, synopsis is AniList's                               | High     | Add original value: JST + local air time, next-episode countdown, theme list inline, season context        | agent         |
| S13 | `/pricing` title short (30)                          | measured                                                                    | Low      | "Pricing & Open Access — Free, MIT, No Ads \| Yozora"                                                      | agent         |
| S14 | Referring domains / brand SERP ownership             | **pending** (Links report)                                                  | —        | needs GSC                                                                                                  | human         |

---

## 1.4 Content value by page type

| Page type                       | What it adds over top-3 results                    | Verdict                                                                          |
| ------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| Home                            | Live countdown + theme player entry point          | **OK but under-exploited** — themes have no rail                                 |
| `/seasonal`, `/seasonal/[slug]` | Same data as LiveChart/MAL/AniChart                | **THIN** — no editorial, no JST-per-market framing                               |
| `/airing`, `/airing/[zone]`     | Timezone-scoped countdowns                         | **Partial** — same shape as incumbents; timezone angle is underexplained on-page |
| `/anime/[id]`                   | AniList synopsis + countdown                       | **THIN** — no original copy, no inline themes                                    |
| `/anime/[id]/themes`            | **Unique:** structured OP/ED + creditless playback | **Differentiated but under-built** (S1–S6)                                       |
| `/character/[id]`               | VA/roles + FAQ                                     | OK; low commercial intent                                                        |
| `/search`                       | —                                                  | correctly `noindex`                                                              |
| `/about`, `/terms`, `/pricing`  | Trust/legibility                                   | Good for trust, no ranking intent                                                |
| `/u/[handle]`                   | User profiles                                      | Not indexed (correct)                                                            |

Original assets available but not surfaced as indexable value: **creditless theme
catalogue** (biggest), JST/local countdown logic, season archives back to 2014,
per-character VA data, `/airing.ics` calendar feed.

---

## 1.5 Authority & brand (partly pending)

| Check                      | Result                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Organization schema        | Present: name, `alternateName` (8 variants incl. 夜空), `sameAs` (GitHub, X, Discord, YouTube), 512px logo |
| WebSite + SearchAction     | Present, correct `urlTemplate`                                                                             |
| Brand-term consistency     | Good in schema; **needs human confirmation** on social bios using the same descriptive pairing             |
| Referring domains          | **pending data** (Links report)                                                                            |
| Missing plausible listings | Not assessed — belongs in `OUTREACH.md`, not measurable from the crawl                                     |

---

## Hypotheses tested and **rejected**

| Hypothesis                                    | Result                   | Evidence                                                                                                               |
| --------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| "Site is not indexed / crawl is blocked"      | **Rejected** (for crawl) | robots.txt allows `/`, sitemap lists 238 URLs, no `X-Robots-Tag` surprises, SSR content present                        |
| "Content is JS-only"                          | **Rejected**             | Every route renders words/links in the initial HTML                                                                    |
| "Canonicals are wrong or duplicated"          | **Rejected**             | Self-referential canonical on every page; `/search` correctly `noindex, follow`; `/anime/<id>` 301s to `/<id>-<slug>`  |
| "404 / soft-404 problem"                      | **Rejected**             | `/anime/999999999`, `/character/999999999`, `/does-not-exist` all hard 404                                             |
| "Brand SERP is unowned due to missing schema" | **Rejected**             | Organization + WebSite + SearchAction + sameAs + alternateName all present                                             |
| "Structured data is missing"                  | **Rejected**, with gaps  | TVSeries, Person, FAQPage, ItemList, BreadcrumbList, MusicPlaylist present. Real gaps: no `VideoObject`, no dynamic OG |
| "Meta keywords hurt"                          | **Fixed**                | Removed site-wide earlier this session                                                                                 |
| "Snippets are the bottleneck"                 | **Not supported**        | Titles/descriptions are within length on 11/13 routes; the winnable SERPs are thin on _pages_, not snippets            |

---

## Phase 2 proposal (needs approval)

Three clusters, chosen for winnability rather than volume:

1. **Per-show OP/ED ("<show> openings and endings", "<show> op list", "ncop/nced")**
   — promise: _every_ theme for the franchise in one structured page, with the
   creditless video playable inline and song/artist/episode data. Requires S1–S5.
   ~20k potential URLs but **generate only where AnimeThemes data exists** (see
   guardrail: ask before >200 auto-generated pages).
2. **Creditless/intent hub (`/themes`)** — promise: browse current-season OP/ED
   with playback, and reach any show's themes. Requires S3, S5.
3. **Season archive, differentiated by schedule framing** — promise: "what airs
   this week in <your timezone>" per season, not a chart clone. Requires S8 and
   original copy; **lowest priority** given five incumbents.

Explicitly **not** pursuing: "anime airing today", "anime schedule", "fall 2026
anime chart" as head terms. Evidence in 1.2.

---

## What I need to finish Phase 1

1. Search Console **Performance** export (drives 1.1 and the "which class of
   problem dominates" conclusion).
2. **Pages → Indexing** and **Core Web Vitals** exports.
3. Approval for the Phase 2 clusters above, and confirmation on anime
   attribution/licensing before building thousands of pages on AnimeThemes data
   (business decision, not a technical one).
4. Owner confirmation that brand socials use the same descriptive pairing
   ("Yozora — anime airing tracker") as the schema.

Until (1) lands, I will not claim any ranking cause-effect, and 1.1 stays empty
by design rather than filled with guesses.
