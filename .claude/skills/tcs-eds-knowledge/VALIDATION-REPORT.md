# Knowledge-base validation report

Three rounds:
- **Round 1** (scenarios 1–7): the static frontend knowledge.
- **Round 2** (scenarios R2-1 to R2-8, plus the composition run D2): the two-repository,
  Edge Function, crawlability and accessibility extension.
- **Round 3** (scenarios R3-1 to R3-8): decorators, the page lifecycle and shared
  utilities.

## Round 1

- Validated: 2026-12-27, against `main` at `635bf3c`, on branch `feature/agent-knowledge-base`
  (uncommitted).
- Method: every scenario ran as a **dry run** in a throwaway copy of the repository outside
  the project. The project files, Universal Editor, AEM Author, Document Authoring and EDS
  preview/live were not changed. The scenario 6 browser fault was injected into the open
  page only and removed again.
- Skills used in each scenario: `tcs-eds-knowledge` (this skill: where things are and how
  they work here) and `aem-eds-coding-standards` (the rules: `CORE-*`, `UE-*` and so on).
- Validator counts are written as `model-validator` / `section-model-check` checks passed.

## Summary

| # | Scenario | Result | Knowledge-base fixes made from it |
|---|---|---|---|
| 1 | Create a TCS content block (Teaser) | PASS as documented. R-11 reproduced: making it insertable fails `check:section-model` | none (R-11 was already documented) |
| 2 | Add a block variation | PASS | none |
| 3 | Extend a proxy (Proxy Button "Size") | PASS: the manifest rule and the Adobe-file guard both behave as documented | none |
| 4 | Add a Universal Editor property | **Gaps found.** The naive approach fails lint twice | 3 corrections (below) |
| 5 | Section theme change (new Background Color) | PASS: all three edits needed, as documented | count wording |
| 6 | Responsive troubleshooting | PASS: computed layout matches the reference at 5 widths, and an injected fault was found | console one-liner added |
| 7 | Compare with an Adobe boilerplate update | PASS: real `main` has no differences; a simulated release was classified correctly | none |

## Scenario 1: create a TCS content block

**Request:** "Create a Teaser block with image, text and a call to action."

- **Located:** `references/block-development.md` (16 steps at the time, 20 since round 2; and templates), then
  `component-governance.md` and `CORE-08`, `UE-02`, `ARCH-03`.
- **Files touched (copy only):**
  - `blocks/tcs-content/teaser/_teaser.json`, `teaser.js`, `teaser.css`: the templates
    from `block-development.md`, used verbatim;
  - `scripts/scripts.js`: `BLOCK_PATHS` entry `teaser: 'tcs-content/teaser'`.
- **Results:**

| Step | Outcome |
|---|---|
| `build:json` | PASS, 203/203 and 84/84 |
| eslint (`--no-ignore`: JS, the model and the generated `component-models.json`) and stylelint | PASS, 0 problems |
| Catalog generator | Lists `teaser` in TCS Content, "not insertable", loads via `BLOCK_PATHS` |
| Without the `BLOCK_PATHS` entry | Catalog flags "**not in BLOCK_PATHS: will not load**" |
| `_teaser.json` in a flat `blocks/teaser/` | Validator FAIL "every block definition file is in an approved group folder". With the template path as-is, the merge tool crashes first: the `../../../models/` path assumes the 3-level group folder (which is the correct place) |
| Adding `teaser` to the section filter + governance | **FAIL** `check:section-model` 83/84, "Proxy filter = OOTB filter … minus the documented exclusions". This is risk R-11 |

**Compliance:** CORE-01, -02, -08 and -09 met. Universal Editor rendering NOT RUN (needs
a pushed branch, CORE-12).

**Gap (project, not the KB):** R-11. No new block can become insertable until the section
filter rule is changed with the user's agreement (CORE-10).

## Scenario 2: add a block variation

**Request:** "Add an image-left / image-right layout to the Teaser."

- **Located:** `references/block-variations.md` (the `classes` select template, CSS
  pattern, catalog check).
- **Done:** inserted the documented `classes` select; added `.teaser.image-left` CSS in a
  `min-width: 37.5rem` query.
- **Results:**
  - `build:json` PASS 203/203 and 84/84;
  - eslint and stylelint PASS;
  - the catalog shows "Available variations: `classes`: `image-left` / `image-right`" and
    keeps the shared block options separate.

**Compliance:** UE-06 (variation as class), CSS-* mobile first, rem breakpoint.

## Scenario 3: extend a proxy

**Request:** "Add a Size option (Medium/Large) to the Proxy Button."

- **Located:** `references/proxy-overlays.md` section 4.1, `CORE-01`.

| Attempt | Outcome |
|---|---|
| Field added to `proxy-button.model.json` only | FAIL 202/203: "TCS fields match the approved extensions in the manifest - model [buttonSize], manifest [none]" |
| Field + `tcsExtensions: ["buttonSize"]` in `upstream-manifest.json` | PASS 203/203 and 84/84 |
| Field added to Adobe's `models/_button.json` instead (wrong) | FAIL: "models/_button.json is unchanged since the baseline (sha256)" |

**Compliance:** CORE-01 is enforced by the build, as documented.

## Scenario 4: add a Universal Editor property

**Request:** "Add a 'Show badge' toggle and a 'Badge text' field that only appears when the
toggle is on."

| Attempt | `build:json` | `npm run lint` |
|---|---|---|
| `showBadge` (boolean) + `badgeText` (text, `condition`) | PASS | **FAIL**: `xwalk/max-cells` "found 6 for teaser"; `xwalk/no-orphan-collapsible-fields` |
| `badge_show` + `badge_label` (own group) | PASS | **FAIL**: `max-cells` "found 5" |
| `classes_badge` (boolean, a class) + `text_badge` (in the text cell, `condition`, `validation.maxLength`) | PASS | **PASS** |
| `select` with a default that is not one of its options | PASS | PASS: **not caught** |

**What was wrong or missing in the KB, now fixed:**

1. It said `classes*` fields "don't count" toward the 4-cell limit. The plugin source
   (`eslint-plugin-xwalk/lib/rules/max-cells.js`) shows that they form one group and count
   as **one** cell. Fixed in `block-variations.md`, `block-development.md` step 4 (step 6 since round 2),
   `troubleshooting.md` and `templates/new-block-checklist.md`.
2. The reserved suffixes (`Text`, `Title`, `Type`, `Alt`, `MimeType`) and the orphan rule
   were not documented. Added to `universal-editor.md` section 3 and `troubleshooting.md`.
3. It implied that select defaults are always validated. Only the proxy models are checked.
   Corrected in `universal-editor.md` section 3.

**Remaining:**
- The Teaser template is at the 4-cell limit (image, text, link, block options). Any new
  content field must join an existing group or the block needs a different structure.
- How `text_badge` renders inside the text cell on EDS is NOT VERIFIED (needs Author and a
  pushed branch).

## Scenario 5: section theme change

**Request:** "Add a 'Light blue' background colour to Proxy Section."

- **Located:** `references/section-development.md` section 5.

| Edits made | `check:section-model` |
|---|---|
| `section-config.js` `BACKGROUND_COLORS` only | FAIL 83/85: options don't match; no `.bg-light-blue` CSS |
| + model option in `backgroundColorLight` | FAIL 84/85: no CSS |
| + `.bg-light-blue` rule in `proxy-section.css` | PASS 85/85 |

The KB's 3-step procedure is exactly what the validator needs. The check count changed
(84 → 85), so the hard-coded "84 checks" in `section-development.md` was reworded.

## Scenario 6: responsive troubleshooting

**Request:** "The page scrolls sideways on mobile / check the layout at each breakpoint."

- **Located:** `references/troubleshooting.md` "Layout and styling";
  `references/css-design-system.md`.
- **Measured in the preview** (home page, 3 sections), layout `main > .section > div`:

| Width | Horizontal overflow | Gutter | Content width | Menu button |
|---|---|---|---|---|
| 320 | no | 16px | 320 | shown |
| 600 | no | 24px | 600 | shown |
| 900 | no | 24px | 900 | hidden (header breakpoint 56.25rem) |
| 1200 | no | 80px | 1200 | hidden |
| 1600 | no | 80px | 1440 (max 90rem), centred | hidden |

- All values match the KB (16/24/80px, `37.5rem`/`75rem`, header `56.25rem`, 1440px).
- **Injected fault** (browser only): `p { width: 400px }` at 320px. The confirm step found
  overflow (scroll width 416) and named the `p` element. It was removed afterwards; no
  overflow remained.
- **KB fix:** the "Confirm" column now holds the console one-liner used here.

## Scenario 7: compare with an Adobe boilerplate update

- **Located:** `references/proxy-overlays.md` section 5 (`npm run compare:proxy-models`).
- `compare:proxy-models --ref main` against Adobe's real `main`: **no differences** from
  baseline `941e2bc` (run during discovery).
- **Simulated release** (copies of the 6 Adobe models in a temp folder, compared with
  `--dir`; exit 2):
  - button: field added → `[compatible]`; default changed → `[review]`;
  - section: `id` added → `[conflict]`, because `id` is a TCS extension name (Anchor
    Name); the proxy is flagged `[invalid]` until resolved.
- This matches the KB's classification table and its "conflict means rename or adopt"
  guidance.

## Knowledge-base self-check

Final runs on 2026-12-27, after all fixes above:

| Check | Result |
|---|---|
| `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` (catalog current; cited paths, npm scripts and rule ids exist; links resolve) | PASS 98/98 |
| `generate-catalog.mjs --check` | PASS, 9 components |
| `npx eslint --no-ignore --ext .mjs,.json` on the KB `scripts/` (dot folders are skipped by `npm run lint`) | PASS, 0 problems |
| `npm run lint` (project) | PASS |
| `npm run build:json` (project) | PASS 203/203 and 84/84 |
| Project files changed outside `.claude/skills/tcs-eds-knowledge/` | none (`git status`) |

## Round 2: two repositories, Edge Functions, crawlability, accessibility

- **Validated:** 2026-12-27.
  - `tcs-eds` `main` at `1b4a531`, on local branch `feature/agent-knowledge-base-v2`
    (uncommitted).
  - `tcs-edge-function` `main` at `a84074d`, read-only clone. The clone is unchanged
    (`git status` clean after every scenario).
- **Method:**
  - Frontend scenarios ran in throwaway copies of `tcs-eds`.
  - Edge scenarios ran in a scratch copy of `tcs-edge-function`, built with
    `@fastly/js-compute` 4.4.2 and served by Viceroy 0.23.0 (the runtime behind
    `aio aem edge-functions serve`).
  - Backends: a local mock origin and mock API (Node), plus the real
    `main--tcs-eds--sradha-tcs.aem.live` origin (read-only GET).
  - Browser checks used Playwright, with JavaScript enabled and disabled.
  - Nothing was deployed, pushed or published.
  - No AEM, DA or EDS content was changed.
- **Prototype code:** `references/examples/edge-composition-prototype.md`. The mock
  server isn't included: it served the two test pages and the `news`, `slow` (3 s) and
  `broken` (500) sources.

### Summary

| # | Scenario | Repository | Skill references used | Result |
|---|---|---|---|---|
| R2-1 | Static Card block | `tcs-eds` only | `repository-boundaries.md`, `block-development.md`, `static-eds-native-html.md` | **PASS** |
| R2-2 | Dynamic API-driven Card block | presentation in `tcs-eds`; data and HTML in `tcs-edge-function` | `html-stitching.md`, `dynamic-edge-functions.md`, `templates/edge-function-checklist.md` | **PASS locally**; production NOT RUN (G-13) |
| R2-3 | Variation on an existing block | `tcs-eds` | `block-variations.md` | **PASS** |
| R2-4 | Extend TCS Proxy Image | `tcs-eds` | `proxy-overlays.md` | **PASS** |
| R2-5 | Dynamic public listing | `tcs-edge-function` | `html-stitching.md`, `ai-crawlability.md` | **PASS locally (D2)**; production NOT RUN (G-13) |
| R2-6 | Authenticated dynamic component | `tcs-edge-function` | `dynamic-edge-functions.md` section 6 | **PASS locally**; real IdP validation NOT RUN |
| R2-7 | Section theme behaviour | `tcs-eds` | `section-development.md`, `css-design-system.md`, `accessibility.md` | **PASS** |
| R2-8 | Adobe boilerplate model upgrade | `tcs-eds` | `proxy-overlays.md` section 6, `blocks/tcs-proxy/shared/README.md` | **PASS** (simulated release) |

### R2-1: static Card block

- **Affected files (copy):**
  - `blocks/tcs-content/card/_card.json`, `card.js`, `card.css`: the Teaser templates
    from `block-development.md`, renamed;
  - the `BLOCK_PATHS` entry in `scripts/scripts.js`.
- **Results:**
  - `build:json` 203/203 and 84/84.
  - eslint and stylelint PASS.
  - No `fetch(` in the block.
  - Catalog row 15 "API dependencies: none".
  - `tcs-edge-function` untouched.
- **Found:** catalog row 5 ("Static or dynamic") shows **NOT VERIFIED** until a
  `catalog-notes.json` entry is added. That is the intended prompt
  (`knowledge-maintenance.md` section 1).

### R2-2 and R2-5: dynamic card / public listing (composition run D2)

**`tcs-eds` side (copy):**
- **Block:** `blocks/tcs-content/dynamic-listing/`.
  - Model: a `classes_source` select (approved ids only) and a required richtext fallback.
  - JS: decorates composed markup or keeps the fallback, plus an editor-only note; no
    imports, no `fetch`, no secrets.
  - CSS: tokens only, `37.5rem` / `75rem` grid.
- **Results:** `build:json` 203/203 and 84/84; lint PASS. Catalog row 9 lists the source
  ids as the block's variations.

**`tcs-edge-function` side (scratch copy):** `src/compose.js`, `src/sources.js`,
`src/index.js`, tests and `fastly.toml` local stores. Unit tests (mocha): **9 passing**
(7 new, 2 from the boilerplate).

| Check (curl, no JavaScript) | Result |
|---|---|
| Composed listing in `<main>` | 3 items as `ul > li > article > h2 > a` + `time` + `p`; `data-ef-status="rendered"` |
| XSS in API data | `<script>` and `<img onerror>` rendered as text; `javascript:` link dropped |
| Timeout (500 ms vs a 3 s source), HTTP 500, unknown id | page 200 in 0.51 s; 3 × `data-ef-status="fallback"`; authored texts kept |
| Passthrough | 404 → 404; CSS unchanged; real home page via `aem.live` byte-identical with the origin's `surrogate-key` |
| Cache headers | composed: `surrogate-control: max-age=300`, `cache-control: public, max-age=60`, `surrogate-key: page-news-test site-head listing-news`; fallback: `max-age=60`; no listing: the origin's headers |
| Method | `POST` → 405 |

| Browser check | Result |
|---|---|
| JavaScript disabled, 375 px | `h1` + 3 × `h2`; 3 list items; links `/news/ai-lab`, `https://www.example.com/partners`; no horizontal overflow |
| Block decorate on the composed page | `is-live`, 3 `.dynamic-listing-item`; **0 network requests** |
| Block decorate on the fallback page | `is-fallback` for the failed sources; **0 network requests** |
| The same in the editor (`data-aue-resource`) | author note added to fallback blocks only |

**Defects found and fixed in the prototype, and documented:**

1. **Stale cache.** The composed page copied the origin's
   `surrogate-control: max-age=172800`, which would pin a 5-minute listing for 2 days.
   It is now capped at the shortest source ttl, and at 60 s when a source fell back
   (`html-stitching.md` section 5).
2. **Heading level.** The listing used `h3` under the page `h1` (skipped level). The
   default is now context + 1 (`accessibility.md` section 4).

### R2-6: authenticated component

| Request | Result |
|---|---|
| `/my-account/profile`, no credentials | 401, `cache-control: private, no-store`, `x-robots-tag: noindex, nofollow`, `vary: Authorization`, no `surrogate-key` |
| Malformed token | 401, same headers |
| Well-formed token | 200, same headers |
| Public page with `Authorization` and `Cookie` | byte-identical to the anonymous response; no private text |

**NOT RUN:** real token validation (IdP, JWKS) and Adobe Managed CDN OIDC. The prototype
only checks the token's shape, and says so in its code.

### R2-3: variation on an existing block (Fragment)

- A `classes` select (`boxed`) was added before the shared options in `_fragment.json`,
  with `.fragment.boxed` CSS using tokens.
- `build:json` PASS; lint PASS (the cell count stays within the limit).
- No new block folder.
- The catalog shows "`classes`: `boxed`" separately from the shared options.

### R2-4: extend TCS Proxy Image

| Step | Result |
|---|---|
| `imageCaption` added to `proxy-image.model.json` only | FAIL 202/203 "TCS fields match the approved extensions … model [imageCaption], manifest [none]" |
| + `tcsExtensions: ["imageCaption"]` | PASS 203/203 and 84/84; lint PASS |
| Adobe `models/_image.json` | sha256 equals the manifest (unchanged) |
| Composed `image` model | `image`, `imageAlt`, `imageCaption` |

### R2-7: section theme behaviour

- **Change (copy):** in `.theme-dark, main .section.dark`, `--color-link-hover` changed
  from `var(--color-action-primary)` to `var(--color-action-hover)`. Both are existing
  role tokens.
- **Results:** stylelint PASS; `build:json` PASS; no hex added.
- **Contrast** of hover text against the two dark surfaces (computed from the token
  values):

| Hover colour | On `--color-blue-950` (dark canvas) | On `--color-grey-900` (dark panel) |
|---|---|---|
| `--color-blue-400` (before) | 5.36:1 | 5.06:1 |
| `--color-blue-200` (after) | 9.54:1 | 9.0:1 |

Both pass 1.4.3 AA (4.5:1).

### R2-8: Adobe boilerplate upgrade (simulated release)

- **Simulated release:** Adobe adds `linkAriaLabel` to `_button.json` and `id` to
  `_section.json`.
- **`compare --dir`:** exit 2.
  - button `[compatible]`;
  - section `[conflict]` ("Adobe now defines a field "id", which is a TCS extension
    name"), with 3 `[invalid]` items for `proxy-section`.
- **Selective adoption** (procedure step 5): copied `_button.json` byte-for-byte and
  updated the manifest `sha256`.
  - `build:json` PASS 203/203 and 84/84;
  - the composed `button` model gained `linkAriaLabel` with no proxy edit;
  - `_section.json` left on the baseline (the conflict needs a decision, step 4).
- **NOT RUN:** `verify:proxy-baseline` (the simulated release has no real upstream ref).
  `compare:proxy-models --ref main` against Adobe's real `main` reported no differences
  in round 1.

### Crawlability baseline (published site, no JavaScript)

| Check | Result |
|---|---|
| `curl https://main--tcs-eds--sradha-tcs.aem.live/` | main content present (2 sections, 284 text characters); `<header></header>` and `<footer></footer>` empty; no `lang`; two `h1`; canonical on `aem.live`; no JSON-LD |
| Headers | `x-robots-tag: noindex, nofollow` on `aem.live` and `aem.page` (expected) |
| `/robots.txt` | default aem.live disallow-all FAQ (expected on these hosts) |
| `/sitemap.xml` | `https://undefined/…` locations, including both fragment pages |
| Site CDN configuration | `cdn.json` 404: no production host |
| Browser with JavaScript disabled | headings `h1`, `h1`; 0 links in the page; header and footer empty |

### Knowledge-base self-check (round 2)

See the final run in the implementation summary. Commands:
- `TCS_EDGE_FUNCTION_DIR=<clone> node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs`;
- `generate-catalog.mjs --check`;
- `npx eslint --no-ignore` on the KB scripts;
- `npm run lint`;
- `npm run build:json`.

## Round 3: decorators, lifecycle and shared utilities

- **Validated:** 2026-12-27.
  - `tcs-eds` `main` at `b1e9c29`, on local branch `feature/kb-decorators-utilities`
    (uncommitted).
  - `tcs-edge-function` `main` at `a84074d`, read-only clone; `git status` clean after
    every scenario (no edge code was needed in this round).
- **Method:**
  - All scenario code ran in a throwaway copy of `tcs-eds` outside the project, served by
    the AEM CLI with local `drafts/` pages.
  - Browser checks used Playwright at 1280 px: a `MutationObserver` and resource timing
    for the lifecycle trace, then DOM, computed-style and request checks.
  - Nothing was deployed, pushed or published. No AEM, DA or EDS content was changed.
- **Test pages (copy only):**
  - `r3`: default content, a fragment, an `image-left` teaser with an anchor and an
    animation, and invalid section metadata;
  - `r3-dyn`: a composed and a fallback dynamic listing, an empty fragment, two teasers;
  - `r3-dup` / `r3-anchorfrag`: a page section and a fragment section with the same
    anchor.

### Summary

| # | Scenario | Skill references used | Result |
|---|---|---|---|
| R3-1 | New block decorator (Teaser) | `decorators.md` section 4, `block-development.md` | **PASS** |
| R3-2 | Block variation: decorator unchanged | `block-variations.md` Q7, `decorators.md` section 4 | **PASS** |
| R3-3 | Section decorator change (theme `color-scheme`) | `section-development.md` 5a, `decorators.md` section 3 | **PASS** |
| R3-4 | Idempotency (second run, editor-style fresh copy) | `decorators.md` section 5 | **PASS** for the core decorators; 2 findings, 1 new defect (G-22) |
| R3-5 | Shared utility instead of a duplicate | `utilities.md` sections 1, 5, 7 | **PASS**; 1 generator defect found and fixed |
| R3-6 | Missing or invalid authored content | `decorators.md` section 4 rules | **PASS** |
| R3-7 | Decorator on Edge-composed HTML | `decorators.md` section 7, `utilities.md` section 6 | **PASS** (0 requests from the decorator) |
| R3-8 | Crawlability of decorated content | `decorators.md` section 6, `ai-crawlability.md` | **PASS** for page content; G-12 confirmed for the fragment; G-23 new |

### R3-1: new block decorator (Teaser)

- **Change (copy):** `blocks/tcs-content/teaser/` from the `block-development.md`
  template, registered in `BLOCK_PATHS`.
- **Lifecycle trace (r3, 1280 px), milliseconds after navigation start:**

| Time | Event |
|---|---|
| 72–73 | `aem.js`, `scripts.js`, `styles.css` requested |
| 90–134 | CSS `@import`s, `proxy-section.js`, `section-config.js` |
| 166 | `decorateMain` finished (synchronous), `body.appear`, section 1 loaded |
| 167 | `fonts.css` (viewport ≥ 900 px) |
| 168 | header and fragment CSS/JS requested |
| 182 | fragment and nav `.plain.html` fetched |
| 189–193 | blocks loaded one after another, in document order |
| 194 | footer and `lazy-styles.css` requested |
| 408 / 426 | footer / header `data-block-status="loaded"` |
| 3195 | `delayed.js` |

- **Decorated DOM:** section 1 `fixed-width`; the teaser has `id="anchor-teaser-one"`
  (block anchor) and `animate-ready`; buttons get primary/secondary/accent classes; the
  inline link keeps its `title`.
- **Checks (copy):** eslint and stylelint exit 0; `build:json` 203/203 and 84/84.

### R3-2: block variation, decorator unchanged

- **Change (copy):** CSS only. `.teaser.image-left` is a two-column grid from `37.5rem`.
  `teaser.js` was not changed.
- **Result (1280 px):** `image-left` computes `display: grid` with columns
  `365.328px 730.672px`; the default teaser computes `display: block`.

### R3-3: section decorator change (theme `color-scheme`)

- **Change (copy):** `color-scheme: light` on `.theme-light` and `color-scheme: dark` on
  `.theme-dark, main .section.dark` in `styles/global.css`. No JavaScript change; the
  classes come from `decorateProxySections`.
- **Result:**

| Section | Classes | `color-scheme` | `color` |
|---|---|---|---|
| Default (no metadata) | `section fixed-width` | `normal` | `rgb(12, 12, 12)` |
| Dark | `section full-width theme-dark bg-dark-panel rounded-edge …` | `dark` | `rgb(255, 255, 255)` |
| Fragment section inside the dark section | `section fixed-width` (no theme class) | `dark` (inherited) | `rgb(255, 255, 255)` |
| Light, with invalid values that fell back | `section fixed-width theme-light bg-light-panel has-background-image …` | `light` | `rgb(12, 12, 12)` |

- Invalid values gave three console warnings (Content Width `huge`, Style Mode
  `purple`, duplicate anchor `our-services`) and fell back to the approved defaults.
  The background-image layer is `aria-hidden`.
- **Checks (copy):** stylelint exit 0.

### R3-4: idempotency

**Second run on an already-decorated page.** For each item: was the DOM unchanged, and
were extra requests made?

| Run a second time | DOM unchanged | Extra requests |
|---|---|---|
| `decorateIcons`, `decorateSections`, `decorateProxySections`, `decorateBlocks`, `decorateButtons`, `decorateMain` | yes | none |
| `loadBlock` / `loadSections` on every block (status guard) | yes | none |
| Teaser `decorate` called directly | yes | none |
| Fragment `decorate` called directly | **no**: the fragment loads the first link of the content it already loaded (`/drafts/r3`), so the page is loaded into itself | 2 fetches |
| Header `decorate` called directly | yes | none; adds one more `matchMedia` listener (`closeOnEscape` is a named function, so it is not duplicated) |
| CSS | no duplicate `<link>` elements | none |

**Editor-style fresh copy.** The authored teaser was re-parsed from `.plain.html`, then run
through `decorateButtons`, `decorateIcons`, `decorateBlock` and `loadBlock` (the
`editor-support.js` sequence). The result was the same DOM as the original (ignoring the
animation delay), with the same `id`, and no duplicate ids once the old element was
removed.

**New defect G-22.** A fragment section with the same Anchor Name as a page section
produces a duplicate `id` (`#contact` twice). Cause: the duplicate-anchor check in the
section decorator only sees the detached fragment `main`. This is documented in
`section-development.md` (known issues) and `decorators.md` section 5. It is not fixed:
fixing it is a code change.

### R3-5: shared utility instead of a duplicate

- **Found by the KB:** header and footer duplicate the metadata→fragment-path logic
  (`utilities.md` section 5).
- **Change (copy):** `blocks/tcs-containers/fragment/fragment-path.js`, a pure default
  export `resolveFragmentPath(metaValue, fallback, base)`, now used by header and footer.
  Test file: `test/blocks/tcs-containers/fragment/fragment-path.test.mjs`.
- **Results:**
  - `node --test`: 4/4 pass;
  - eslint exit 0;
  - header (`nav .nav-brand` present) and footer both `loaded`; no page errors.
- **Function catalog on the copy:** the new function is listed with its source line, and
  header and footer `decorate` list it under row 10 (Dependencies).
- **Defects found in the generator and fixed in the KB:**
  1. The JSDoc description ran into the `@example` lines. It now ends at the first tag.
  2. Exit code 1 on the copy: the `function-notes.json` stale-entry guard reported 4
     notes for files the older copy does not have (`lint-score.mjs`, `pre-commit.mjs`).
     That is the guard working as designed, not a defect.

### R3-6: missing or invalid authored content

| Case | Result |
|---|---|
| Teaser with one plain-text row | `loaded`, no error |
| Empty teaser | `loaded`, no error |
| Empty fragment block (`<div class="fragment"></div>`) | `loaded`, empty, no request, no error |
| Invalid section metadata | approved defaults plus a console warning (R3-3) |
| Page errors during the run | 0 |

### R3-7: decorator on Edge-composed HTML

- **Change (copy):** the round-2 `dynamic-listing` block. Page `r3-dyn` holds one block
  with `data-ef-status="rendered"` and a list of 2 articles, and one fallback block
  (`source-events`).
- **Result:**
  - The rendered block gets `is-live` with 2 `.dynamic-listing-item`.
  - The fallback block gets `is-fallback` and keeps the authored text.
  - Running `loadBlock` again on all 5 blocks left `main` unchanged.
  - Requests other than code and icons: only the nav and footer fragments (header and
    footer). The listing decorator made **0** requests.
  - `tcs-edge-function` clone: `git status` clean.

### R3-8: crawlability of decorated content (raw HTML, no JavaScript)

| Page | In the initial HTML | Not in it |
|---|---|---|
| `r3` | the `h1` and the authored page content | the fragment's content: only the `r3-fragment` link path is there (G-12) |
| `r3-dyn` | the `h1`, the composed listing (`First item`), the fallback text, and the teaser text | – |

- Decorators add classes, ids and wrappers only; no public text is created by JavaScript
  in any block tested.
- `main--tcs-eds--sradha-tcs.aem.page/`: 200.
- `main--tcs-eds--sradha-tcs.aem.live/`: **401** `x-error: access-not-allowed` (new
  G-23). In round 2 it answered 200.
- `aem.page/sitemap.xml` still lists `https://undefined/…`, although `helix-sitemap.yaml`
  now sets `origin` (b1e9c29). Whether the sitemap is regenerated after that change is
  NOT VERIFIED (G-15).

### Knowledge-base self-check (round 3)

Commands (results in the implementation summary):
- `generate-function-catalog.mjs --check`;
- `generate-catalog.mjs --check`;
- `check-knowledge.mjs`, with and without `TCS_EDGE_FUNCTION_DIR`;
- `npx eslint --no-ignore` on the KB scripts;
- `npm run lint`;
- `npm run build:json`.

**NOT RUN:**
- Universal Editor (branch not pushed, CORE-12);
- the edit cycle in the real editor, which was simulated with a fresh copy (R3-4);
- PageSpeed Insights;
- deployed Edge Functions (G-13).

## Outstanding gaps and dependencies

| # | Item | Status | Owner / dependency |
|---|---|---|---|
| G-01 | R-11: new blocks can't be made insertable without failing `check:section-model` | Resolved in the migration round (agreed check 7/7b extension) | none |
| G-02 | Layout gutters are 16/24/80px (Figma), not the brief's 24/32/48 | Documented gap | Design decision |
| G-03 | No automated tests (no `test/`, no runner); validation is lint + validators + manual | Partly resolved: `node --test test/` for the Separator config and Embed URLs (migration round); no CI step | Test-strategy decision |
| G-04 | No content blocks, block variations, video or gallery pattern exist yet | Partly resolved: Embed (video), Modal, Separator, Columns Container (migration round); no gallery or variations yet | Future work |
| G-05 | Universal Editor dialog/rendering checks for scenarios 1–5 | NOT RUN (branch not pushed, CORE-12) | Push with approval, open UE with `?ref=` |
| G-06 | Select defaults in block models are not validated | Open (scenario 4) | Optional validator improvement |
| G-07 | Placeholder tokens (secondary/accent colours, shadows, motion) marked `[placeholder]` | Documented | Design system |
| G-08 | Two section models (`section` on all 13 Author sections; `proxy-section` for new ones) | Documented | User decision pending (earlier request on hold) |
| G-09 | Whether the new skill is offered automatically in new sessions | **Resolved:** after the merge of PR #12 the skill is listed as `project:tcs-eds-knowledge` | none |
| G-10 | Inter font not self-hosted (R-04); heading anchor offset (R-13) | Documented risks | Separate changes |
| G-11 | `<html lang>` set only by JavaScript | Open (crawl baseline) | Edge rewrite or supported metadata (`ai-crawlability.md`) |
| G-12 | Header, footer and fragment content not in the initial HTML | Open (crawl baseline) | Edge stitching of nav/footer + header/footer change in `tcs-eds` |
| G-13 | No production domain / Adobe Managed CDN; Edge Functions entitlement and config pipeline for `p220207` unverified | **Blocks** deployed composition and production crawler checks | Platform / Adobe admin (`dynamic-edge-functions.md` section 8) |
| G-14 | Canonical points to `*.aem.live` | Open; re-check after G-13 | Config |
| G-15 | Sitemap host `undefined`; fragment pages in the index | Open. `helix-sitemap.yaml` sets `origin` since b1e9c29, but `aem.page/sitemap.xml` still lists `https://undefined/` (round 3); regeneration NOT VERIFIED | Production host + `helix-query.yaml` exclude (approval) |
| G-16 | Home page has two `h1`; placeholder title and description | Open | Authors |
| G-17 | No structured data | Open | Architect decision |
| G-18 | `edgeFunctions.yaml` schema: `functions:` (boilerplate) vs `services:` (newer Adobe examples) | NOT VERIFIED | Check the Experience League schema before the first deploy |
| G-19 | Coding standards `ARCH-01` exception wording vs AD-01 | Alignment recommended | Separate change to the coding standards Skill |
| G-20 | Real IdP token validation for private routes | NOT RUN | IdP details |
| G-21 | No skip link | Recommendation | `tcs-eds` header change |
| G-22 | Duplicate `id` when a fragment section and a page section share an Anchor Name (the check only sees the fragment) | Open, reproduced (R3-4) | `tcs-eds` change to `proxy-section.js` (approval) |
| G-23 | `main--tcs-eds--sradha-tcs.aem.live` answers 401 `access-not-allowed`; `aem.page` answers 200 | Open (R3-8); cause NOT VERIFIED (site access settings?) | Site administrator |
| G-24 | Fragment and header `decorate` are not idempotent if called directly; the `loadBlock` status guard is the only protection | Documented (`decorators.md` section 5) | Optional guards in a separate change |
| G-25 | Duplicated helpers: header/footer fragment path; build-time `same`, `rawUrl`, `fetchText`, `SUPPORTED_COMPONENTS` in two validators | Documented (`utilities.md` section 5); a fix shown in R3-5 (copy only) | Refactor with approval |
| G-26 | Shared runtime helper location `scripts/dom-helpers.js` is a proposal | Not agreed | Architect decision |
