# Yozora Design Rules

Durable visual and UI engineering rules distilled from design reviews and `/break-ui` audits.

## Surfaces & Icons

- **Pair named external services with brand icons and reserve standard UI icons for actions.**
  Use official service marks (`simple-icons` via `PlatformIcon` / `BrandIcon`) whenever naming AniList, MyAnimeList, Discord, GitHub, X, or YouTube, and use Hugeicons / Lucide strictly for standard UI actions without decorative chrome.
  Why: matching service logos visually anchor external tracker and community links while preserving clean Apple-like restraint.
  <!-- 2026-12-09: "when you use list name anilist you can use icon with it of it" / "make it clean apple like ... respectful icons" -->

## Spacing & layout

- **Adapt player headers and failure recovery to narrow (`320px`) mobile widths.**
  Hide secondary metadata badges (`codeLabel`, resolution pills, secondary artist lines) in media player headers below `sm` (`640px`), and expand failed player stages with `min-h-60 sm:min-h-0` plus `overflow-y-auto` on the error overlay.
  Why: keeps the active track title and essential controls legible on phones and prevents 16:9 `aspect-video` boxes (`144px` tall at `320px`) from slicing Retry / Direct Stream actions.
  <!-- 2026-12-09: "cut out details from player in phone or according to size" / "fix all properly and consistently" -->

- **Constrain flex-row `.truncate` children and `<button>` rows explicitly across media and card surfaces.**
  Inside flex containers (`flex`, `inline-flex`, `<button>`, `<Badge>`), put `min-w-0` directly on `.truncate` spans, `min-w-0 flex-1` on shrinking row wrappers, and `overflow-hidden` on full-width flex `<button>` rows (`bun run check:design`).
  Why: prevents WebKit flex `min-width: auto` from letting long anime titles, studio names, or unknown format enums bleed across sibling controls or escape cards.
  <!-- 2026-12-09: "Yozora's logs show repeated UI regressions on long anime titles, empty/1-item states, and narrow mobile widths" / "fix all properly and consistently" -->

- **Keep card metadata and profile fallbacks resilient to sentinel or extreme values.**
  Format card years/counts through `src/lib/utils/display.ts` (`formatAnimeCardMeta`, `formatJoinDate`, `getAvatarInitials`, `cleanPlainText`), attach broken-image `onerror` fallbacks (`Image` and cover/collection `<img>`), and guard `0` vs `null` metrics.
  Why: sentinel `1970-01-01` timestamps, `0` years, UTF-16 `.slice(0, 2)` on ZWJ emoji, and 404 cover URLs look broken on real profiles and cards.
  <!-- 2026-12-09: "fix all properly and consistently" -->

## Motion

- **Keep carousel pagination indicators centered, quiet, and static.**
  Use centered Embla circular dots (`Carousel.Dots`) with low-contrast neutral fills (`bg-foreground/25`, active `bg-foreground`)—never animated bars, high-contrast colors, or blinking transitions.
  Why: static centered dots keep hero carousels subtle and balanced without distracting motion or visual clutter.
  <!-- 2026-12-09: "instead of those lines you can dot dot from embla" / "dot on carosuel contrast and blinking kind of shit looks shit and shift dot to middle" -->

- **Keep theme switching simple and free of decorative animation.**
  Render theme controls as clean static buttons or segmented controls with no animated icons or decorative motion.
  Why: utility chrome should respond crisply without ornamental transitions.
  <!-- 2026-12-09: "don't make this dark mode button make it pretty simple and perfect so animation needed" -->
