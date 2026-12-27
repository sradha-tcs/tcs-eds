# Performance standards (Eager, Lazy, Delayed)

Docs: [Keeping it 100](https://www.aem.live/developer/keeping-it-100) (primary),
[Anatomy of a project](https://www.aem.live/developer/anatomy-of-a-project),
[Web Vitals](https://web.dev/articles/vitals).

Targets:
- **Lighthouse / PageSpeed Insights:** 100 on mobile and desktop (Adobe: "Do not
  submit a pull request for review that doesn't have a green Lighthouse Score for
  mobile and desktop, ideally 100 for both").
- **Core Web Vitals, real users (75th percentile):** LCP ≤ 2.5 s, CLS ≤ 0.1,
  INP ≤ 200 ms. A single lab run is evidence, not a guarantee.
- **Before LCP:** aggregate payload below 100 KB, one origin (Adobe).

## How this project loads (verified in `scripts/scripts.js`)

| Phase | What runs | Where |
|---|---|---|
| **Eager** (`loadEager`) | `lang`, template/theme classes, `decorateMain` (icons, auto-blocks, sections, proxy sections, blocks, buttons), `body.appear`, first section with `waitForFirstImage`. Fonts on desktop (≥ 900px) or if previously loaded. | `styles.css` + its 4 `@import`s, `aem.js`, `scripts.js`, `proxy-section.js`, `section-config.js`, first section's block JS/CSS |
| **Lazy** (`loadLazy`) | Header block (nav fragment), remaining sections, hash scroll, footer block (footer fragment), `lazy-styles.css`, `fonts.css` | per block |
| **Delayed** (`loadDelayed`) | `import('./delayed.js')` after a 3 s `setTimeout` | `delayed.js` (empty) |

Do not replace this sequence. Change it only with a measured reason.

## The six questions (MUST answer for every change; CORE-05)
1. Which phase does the change run in?
2. Does it affect LCP (first section, its images, critical CSS/JS size)?
3. Does it affect CLS (late content, image sizes, fonts, header height)?
4. Does it affect INP (listeners, long tasks, main-thread work)?
5. Does it add a render-blocking resource or a second origin before LCP?
6. Can it be done with less code, later, or only on demand?
Write the answers in the report.

## Eager phase

### PERF-01 Keep the first section light (MUST)
- **Rule:** Blocks likely to be in the first section (hero, teaser) must decorate
  synchronously or with minimal awaits, no network calls other than their own CSS/JS,
  and no dependency on fragments or JSON for the LCP element.
- **Why:** "the fewer blocks the first section has, the faster LCP"; indirection
  delays the LCP candidate.

### PERF-02 LCP image (MUST)
- **Rule:** `waitForFirstImage` (`aem.js`) already sets `loading="eager"` on the first
  image of the first section, so blocks keep delivered images and
  `createOptimizedPicture` at its lazy default. Pass `eager = true` only in a block
  that is always first on the page by design (a hero) and only for its LCP image. If
  separate mobile and desktop images exist, remove the unused one from the DOM.
- **Avoid:** `<link rel="preload">`, `fetchpriority="high"`, preconnect or early hints
  (Adobe: these do not improve LCP and have "a significant negative impact"). CSS
  background images for the LCP.

### PERF-03 Critical CSS budget (MUST)
- **Rule:** `styles.css` and everything it imports are render-blocking. Add to them
  only what the first viewport needs; everything else goes to block CSS or
  `lazy-styles.css`. Do not add new `@import`s.
- **Note:** Risk R-03: four `@import`s already create a request chain (≈ 51 KB
  uncompressed). Any growth must be measured. Consolidating them is a separate,
  measured change.
- **Validate:** Record compressed transfer size of the critical CSS before and after.

### PERF-04 Critical JS budget (MUST)
- **Rule:** Do not add imports to `scripts.js` or `aem.js`'s eager path. Page-wide code
  that is not needed for LCP runs in `loadLazy` or later. Block code loads per block.
- **Validate:** Count eager JS bytes (≈ 47 KB uncompressed today) before and after.

### PERF-05 No second origin before LCP (MUST)
- **Rule:** No third-party request (fonts CDN, analytics, tag manager, A/B testing,
  consent banner) before LCP.

### PERF-06 Fonts (MUST)
- **Rule:** Keep the existing strategy: fallback `@font-face` in critical CSS,
  `fonts.css` loaded after LCP (or eagerly on desktop/cached), self-hosted `woff2`, no
  preload. Subset fonts to needed characters and weights.
- **Note:** Risk R-04 (Inter not shipped).

### PERF-07 Avoid layout shift (MUST)
- **Rule:** Reserved header height (`--nav-height` on `header`) must match the
  rendered header. Images have dimensions. Animations start from a state that occupies
  final space (block-options animations use `transform`/`opacity`).
- **Validate:** Lighthouse CLS and the Performance panel "Layout shifts" track.

## Lazy phase

### PERF-08 Load on demand (MUST)
- **Rule:** Block JS/CSS load automatically per block. Heavy sub-features (video,
  maps, carousels beyond the first slide, forms libraries) load on interaction or
  with `IntersectionObserver`.
- **Rule:** Images below the fold use `loading="lazy"` (default of
  `createOptimizedPicture` unless `eager` is true).

### PERF-09 Same-origin first (SHOULD)
- **Rule:** "the bulk of the payload [should] come from the same origin and is
  controlled by the first party." Prefer self-hosted assets over CDNs.

## Delayed phase

### PERF-10 Martech and consent (MUST)
- **Rule:** Analytics, tag managers, chat widgets, marketing pixels and the consent
  management platform load from `scripts/delayed.js`, and martech only after consent.
  Follow Adobe's pattern: a consent check that declines by default, and martech in a
  separate module imported only after consent. No consent mechanism exists yet: adding
  martech requires adding one first (`security.md` SEC-08).
- **Rule:** The delayed phase must start at least 3 s after LCP. The current
  `setTimeout(…, 3000)` in `loadDelayed` provides this; keep it unless replaced by an
  explicit equivalent.
- **Avoid:** Moving essential functionality (navigation, forms) to delayed; tag
  managers that inject large synchronous scripts. Prefer small, separate scripts.

### PERF-11 Responsiveness (INP) (MUST)
- **Rule:** Event handlers do minimal work and yield before heavy work; no long tasks
  (> 50 ms) from project code; no synchronous layout in handlers; third-party work that
  causes TBT is fixed at the source (web worker, lighter vendor), not moved to lazy.

## Measuring

### PERF-12 Measure, compare, report (MUST for changes that alter what the browser downloads or executes: eager code, critical CSS, first-section blocks, loaded fonts, images, third parties)
Changes with no runtime effect (for example deleting files nothing requests, comments,
docs) state "N/A: no runtime change" with the evidence (for example a grep showing
nothing references the file). Without a pushed branch (CORE-12), use Lighthouse on the
local preview for both runs and mark branch PSI **NOT RUN**; local numbers are
indicative only (no CDN, local machine).
1. **Baseline:** PSI (default mobile and desktop strategies) on the `main` preview
   URL of a page using the affected code, and/or Lighthouse in Chrome DevTools against
   the local preview. Record LCP, CLS, TBT, score and critical bytes.
2. Implement.
3. Run the same checks on the branch URL `https://<branch>--tcs-eds--sradha-tcs.aem.page/<path>`.
4. Compare; investigate any regression; repeat runs (median of 3) for noisy metrics.
5. Report actual numbers with the tool, URL, strategy and date. If a check could not
   run (for example the branch is not pushed, or no network access), mark it
   **NOT RUN** and say why.
- **Rule:** Never fabricate numbers. Never present a single lab run as real-user data.
- **Rule:** INP needs real interaction; in the lab, use TBT and the Performance panel
  interaction track as proxies and say so.
- **Note:** Branch names must keep `<branch>--tcs-eds--sradha-tcs` within 63
  characters and must not contain `--`.
