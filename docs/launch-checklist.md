# Launch & growth checklist

Everything below is either already implemented in the codebase (marked ✅) or
requires a one-time action in a dashboard only you can access (marked ☐).

## 1. Ship the build

Production values live in `.env.production` (gitignored). Start from the
committed template and fill it in:

```bash
cp .env.production.example .env.production
$EDITOR .env.production
```

Follow the [database rollout](../README.md#database-rollout-neon-postgresql) first. Apply any pending migrations explicitly to the intended database; the release script never migrates it. Set `DATABASE_URL` in `.env.production` to the production application connection for that same target.

`bun run deploy` checks migration agreement offline, builds the Worker and typechecks it with the production public settings, then runs the read-only database preflight. Only if all pass does it call `wrangler deploy`, supplying the configured allowlisted secrets with the new Worker version. It does not rewrite `.env` or deploy secrets individually. `bun run deploy --skip-secrets` still runs every gate; use it only if the existing Worker database secret already points to the verified target.

```bash
bun run deploy
bun run indexnow        # optional: re-submit sitemap URLs after a successful release
```

- [ ] `https://yozora.moe/api/health` returns `{"status":"ok"}`
- [ ] `/sitemap.xml` lists ~230 URLs (seasons, time zones, themes)
- [ ] `/airing.ics` downloads a calendar with upcoming episodes

## 2. Email sign-in & account security

Sign-in codes, magic links, confirmation links and password resets are all
delivered through Resend. New password accounts must confirm their address
before they can sign in, and changing the account email needs a code from both
the current and the new inbox.

- [ ] `yozora.moe` shows **Verified** in the Resend dashboard (Domains) with
      sending enabled
- [ ] `RESEND_API_KEY` and `EMAIL_FROM` (for example
      `Yozora <no-reply@yozora.moe>`) set in `.env.production`; optional
      `EMAIL_REPLY_TO` for replies
- [ ] After deploy, request a code on `/sign-in` → **Email code** and confirm
      it arrives (check spam on the first send)
- [ ] Confirm SPF/DKIM records still validate in Resend → Domains → DNS records
- [ ] Passkeys work on `https://yozora.moe/sign-in` (Touch ID / Windows Hello),
      and Settings → Account lists the credential

## 3. Search engine ownership (do this first — you are currently not indexed)

The meta tags are already wired to environment variables; add the tokens, redeploy,
and the tags appear in `<head>` automatically.

| Engine | Where to get the token                                                               | Env var                           |
| ------ | ------------------------------------------------------------------------------------ | --------------------------------- |
| Google | [Search Console](https://search.google.com/search-console) → Add property → HTML tag | `PUBLIC_GOOGLE_SITE_VERIFICATION` |
| Bing   | [Bing Webmaster Tools](https://www.bing.com/webmasters) → Add site → meta tag        | `PUBLIC_BING_SITE_VERIFICATION`   |
| Yandex | [Yandex Webmaster](https://webmaster.yandex.com) → Add site → meta tag               | `PUBLIC_YANDEX_SITE_VERIFICATION` |

Set these `PUBLIC_*` values in `.env.production` before `bun run deploy` so the build can render them. They are public meta tags, not runtime secrets.

Then:

- [ ] Google Search Console → **Sitemaps** → submit `https://yozora.moe/sitemap.xml`
- [ ] Bing Webmaster → **Sitemaps** → submit the same URL (or import from GSC)
- [ ] GSC → **URL Inspection** → request indexing for `/`, `/seasonal`, `/airing`,
      `/seasonal/fall-2026`, `/airing/utc`, `/airing/ist`, one anime page and its
      `/themes` page
- [ ] Verify `site:yozora.moe` returns results in Bing within a few days

DNS verification is an alternative if you prefer not to redeploy: add the TXT
record Google/Bing gives you (Cloudflare DNS → Add record → TXT).

## 4. Analytics (you currently have none)

- [ ] Cloudflare dashboard → **Analytics → Web Analytics** → Enable for
      `yozora.moe`. It is cookieless, free, and needs no code change (Cloudflare
      injects the beacon).
- [ ] Optional: link Search Console to Cloudflare Web Analytics for query data.

## 5. Domain + edge hygiene

- [ ] **www.yozora.moe does not resolve.** Cloudflare DNS → add `www` CNAME to
      `yozora.moe` (proxied), then Rules → Redirect Rules:
      `www.yozora.moe/*` → `https://yozora.moe/$1`, 301.
- [ ] SSL/TLS → Edge Certificates → enable **Always Use HTTPS** and **HSTS**
      (HSTS is also sent by the Worker).
- [ ] Caching → confirm the Worker cache rules from `astro.config.ts` are active
      (`/anime/[id]` 7 days, `/seasonal/[slug]` 6 h, `/airing/[zone]` 5 min).
- [ ] Set an uptime monitor on `/api/health` (Cloudflare Health Checks or any
      free monitor). You had intermittent 503s on unknown URLs — watch the
      5xx rate after launch.

## 6. Distribution (this is what actually creates rankings for a new domain)

A 2-month-old domain with zero links will not rank, no matter how good the code
is. First 20 links matter more than the next 200:

- [ ] GitHub repo: keep the `homepage` field and add a demo GIF to the README
- [ ] X/Twitter: post the launch, the calendar feed, and weekly “airing today”
- [ ] Reddit: r/anime (self-promotion Saturday threads), r/animesuggest,
      r/webdev “I built this”, r/SideProject
- [ ] dev.to / Hashnode: “Building an anime airing radar on Astro + Svelte”
      (technical audience links to side projects)
- [ ] Show HN + Product Hunt (one coordinated launch day)
- [ ] Discord anime servers: share the calendar subscription link, not the homepage
- [ ] Submit to anime directories: MAL club/forum signature, AniList profile bio,
      niche Discord bot lists
- [ ] Ask 5 friends who watch seasonal anime to subscribe to `/airing.ics` — a
      subscribed calendar is a returning user by definition

## 7. Content cadence (30 minutes a week)

- [ ] Every Monday: “What airs this week” post on X, linking the current
      `/seasonal/{season}-{year}` archive
- [ ] On each season start: publish the new season archive, update the previous
      link, and post the top 10 premieres
- [ ] Once per month: one genuinely human-written page (season preview, “best
      openings of …”, “where to watch …”) — Google needs non-database copy

## 8. Weekly check (10 minutes)

- [ ] GSC → Performance: which queries already show the site? Double down on them
- [ ] GSC → Pages: “Crawled – currently not indexed” → add internal links or
      improve those pages
- [ ] Cloudflare Web Analytics: which pages get visits, from where
- [ ] `/api/health` + error rate

## What is already shipped in code

- ✅ Evergreen season archives: `/seasonal/{season}-{year}` (2014 → next year)
- ✅ Global timezone schedules: 19 zones under `/airing/{zone}`
- ✅ Calendar feed: `/airing.ics`
- ✅ Per-anime theme pages: `/anime/{id}-{slug}/themes`
- ✅ Sitemap with `lastmod`, season archives, time zones and theme pages
- ✅ Env-driven Google/Bing/Yandex verification tags
- ✅ IndexNow key + `bun run indexnow`
- ✅ 404 + 500 pages, security headers, `no-store` on error responses
- ✅ Search palette actually searches (⌘K)
- ✅ Passwordless auth: 6-digit email codes, magic links, and passkeys alongside passwords
- ✅ Passkey management in Settings → Account (add, list, remove)
- ✅ Required email confirmation before password sign-in, with resend + OTP email change flows
- ✅ Password reset by emailed link, OTP sign-in codes hashed at rest
