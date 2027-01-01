# Troubleshooting

Each entry gives the symptom, the likely cause in this repository, how to confirm it and
the fix. Verified against the code on 2026-12-27 at `635bf3c` (section "Decorators and
utilities" at `b1e9c29`); items marked (observed) happened during this project.

## Blocks and loading

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Block renders as raw rows, no styling | Missing from `BLOCK_PATHS`, so the loader requests `/blocks/<name>/<name>.js` (404) | Network tab: 404 for the block JS/CSS; `data-block-status` still `loaded` (loadBlock catches errors) | Add `<name>: '<group>/<name>'` to `BLOCK_PATHS` in `scripts/scripts.js` |
| Console: `failed to load module for <name>` | Exception in `decorate()` or a bad import path (grouped blocks need `../../../scripts/…`) | Stack trace in the console | Fix the import or guard optional elements (`ARCH-11`) |
| Block CSS 404 although JS works | `<name>.css` doesn't exist | Network tab | Create the file (it may be empty). `loadCSS` rejects on 404 |
| Block is undecorated inside a fragment | Fragment content is decorated with `decorateMain` + `loadSections` from `scripts.js`. A block that imports `loadBlock` from `aem.js` ignores `BLOCK_PATHS` | Search the imports | Import the loaders from `scripts/scripts.js` |
| Header or footer missing; console `Cannot read properties of null` | Nav/footer fragment returned 404, or the nav has no first section (R-01, R-02) | `/references/header-references/nav.plain.html` (or the `nav` metadata path) | Publish the nav/footer page; the code fix is a separate approved change |
| Header crashed after the nav button changed (observed, fixed in PR #5) | Brand link wrapped as a button: `p.button-wrapper` instead of `p.button-container` | n/a | `header.js` uses `closest('.button-wrapper, .button-container')`, null-safe |

## Decorators and utilities

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Block content duplicated, or a fragment shows the wrong page (observed in round 3) | A block's `decorate` was called directly a second time, bypassing `loadBlock()`'s status guard; the fragment then loads the first link inside its own content | Search for direct `decorate(` / `mod.default(` calls | Call `loadBlock(block)`; never `decorate` directly (`decorators.md` section 5) |
| Menu toggles twice, or works on a removed nav | Header `decorate` ran twice on one element: one more `matchMedia` listener each time (observed in round 3) | Count listeners (`testing.md` section 9) | Same as above; new code uses an `AbortController` (`JS-05`) |
| Two elements with the same `id`; `#anchor` jumps to the wrong place (observed in round 3, G-22) | A fragment section has the same Anchor Name as a page section; fragments are decorated before insertion | Duplicate-id snippet (`testing.md` section 9) | Rename one of the anchors; the code fix needs approval (`section-development.md` section 6) |
| A page-level change works on published pages but not after an edit in Universal Editor | The step was added to `decorateMain` but not to `editor-support.js` | Edit the section in the editor; inspect the classes | Add it to the matching `applyChanges` branch (`UE-07`) |
| Helper works locally in Node but 404s in the browser | Runtime code placed in `blocks/tcs-proxy/shared/` or a `tools/` folder, which `.hlxignore` keeps off the site | Network tab: 404 on the import | Move it to `scripts/` or the block (`utilities.md` section 4) |
| Block decorated with the wrong path or without anchor/animation | `loadBlock` imported from `scripts/aem.js` | Search the imports | Import from `scripts/scripts.js` |
| Buttons inside a block look wrong or the block expected plain links | `decorateButtons` ran on the block content before `decorate` | `p.button-wrapper` inside the block | Plan for it in the content contract, or undo it in `decorate` as the header does for the brand link |
| Exception in a decorator stops the whole page | Page decorators in `decorateMain` have no `try/catch` | Console stack trace from `scripts.js` | Wrap optional page steps (`decorators.md` section 2) |

## Universal Editor

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Component not in the add menu | Not in the container's filter **and** `component-governance.json`, or the definition is outside a TCS group folder | `component-filters.json`, `npm run build:json` output | Governance procedure (`component-governance.md`) |
| TCS components "not visible" (observed) | Menu titles equal to Adobe's ("Button") looked like Adobe components | `component-definition.json` titles | Titles "Proxy …" (PR #7) |
| Section shows only Section Name + Style (observed) | The section was saved with model `section` (inserted before PR #9). AEM picks the dialog from the node's `model` | Author node JSON: `model` property; DOM `data-aue-model` | Expected; moving it to `proxy-section` is a content migration that needs approval |
| New section labelled "Section" in the content tree (observed) | The label is the Section Name; it was empty | Node `name` | Template default `name: Proxy Section` (PR #8); old sections keep their label |
| Field edit triggers a full reload | `editor-support.js` couldn't patch (no resource, no content) | Console during the edit | Make decoration idempotent; keep instrumentation (`moveInstrumentation`) |
| Element not selectable after decoration | `data-aue-*` attributes lost when the element was replaced | Inspect the attributes | `moveInstrumentation(from, to)` |
| Model change not visible in the editor | Generated files not rebuilt/committed, or the editor isn't on the branch | `git status` of `component-*.json`; URL has `?ref=` | `npm run build:json`, commit, push with approval |

## Build and lint

| Symptom | Likely cause | Fix |
|---|---|---|
| `xwalk/max-cells` error | More than 4 cells in a block model | Group (`name_part`) or collapse (`…Text`, `…Alt`) fields (`UE-04`); all `classes*` fields together count as one cell |
| `xwalk/no-orphan-collapsible-fields` error | A field ends in `Text`/`Title`/`Type`/`Alt`/`MimeType` with no base field | Rename it (for example `badgeLabel`), or add the base field (`universal-editor.md` section 3) |
| Validator: "… is unchanged since the baseline (sha256)" FAIL | An Adobe `models/_*.json` was edited | Revert it; put the change in the proxy |
| Validator: "TCS fields match the approved extensions" FAIL | Field added without a `tcsExtensions` entry (or vice versa) | Update both |
| Validator: "every block definition file is in an approved group folder" FAIL | `_<name>.json` in a flat `blocks/<name>/` | Move it to `blocks/tcs-content/<name>/` |
| `check:section-model` FAIL "Proxy filter = OOTB filter …" after adding a block to `section` | The id isn't appended after the OOTB-derived ids, or the order differs from governance `containers.section.components` (check 7b; R-11 resolved) | `block-development.md` section 4 |
| "component-*.json is up to date … run npm run build:json" FAIL | Sources changed without a rebuild (the hook skips `*.model.json`, R-07) | `npm run build:json` |
| PR check `aem-psi-check` "provide test url" (observed) | PR body lacks the test URL | Add `URL for testing: https://<branch>--tcs-eds--sradha-tcs.aem.page/` |

## Layout and styling

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Content touches the screen edge | Full Width section: blocks get no gutter by design | `.full-width` on the section | Use `.content-layout` inside the block |
| Content wider than 1440px | Element outside the section wrappers, or `max-width` overridden | Computed `max-width` on `main > .section > div` | Remove the override; Fixed Width is the default |
| Horizontal scrollbar on mobile | Fixed widths, negative margins, `100vw`, wide media | At 320px, list elements past the viewport in the console: `[...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)` | Use `%`/`rem`, `.media-constrained`, `min-width: 0` in grids |
| Wrong colours in a dark section | Hard-coded colour or a primitive token in block CSS | Computed colour vs `--color-text-primary` | Use role tokens |
| Highlight section turned white | a class with a background painting over `.highlight` | Classes on the section | Style Default must add no class (`SECTION_STYLES['']`) |
| Anchor target hidden under the header | Heading `scroll-margin-top` (2.5rem) is smaller than the 4rem header (R-13) | Navigate to `#id` | Sections use `--sticky-header-offset`; the fix for headings is a separate change |
| Text flashes in Arial | Inter isn't self-hosted (R-04) | Network: no Inter font request | Not fixed; needs a design decision |
| Image blurry | Rendition smaller than display size × DPR | `currentSrc` and natural width | Larger breakpoints in `createOptimizedPicture`, or a larger asset |

## Dynamic content, composition and crawlability

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Dynamic listing missing on `*.aem.page` / `*.aem.live` / in Universal Editor | Expected: composition runs only on the production domain behind the Adobe Managed CDN | `data-ef-status` absent; fallback shown | Test on the production domain or with a local function serve (`html-stitching.md` section 2) |
| Listing missing on production | Origin selector doesn't match the path, the function isn't deployed, or the source failed | `data-ef-status` absent (not routed) vs `fallback` (source failed); `aio aem edge-functions tail-logs <name>` | Fix the `cdn.yaml` condition, or the source (timeout, auth, shape) |
| Listing stale for hours | Composed page inherited the origin's `Surrogate-Control` (up to 172800 s) | `curl -sI` the page | Set `Surrogate-Control` ≤ the shortest source ttl; purge `listing-<id>` (CDN) and `purge-cache` (function) |
| `Requested backend named '…' does not exist` | More than 32 backend requests, or the origin isn't declared | count the fetches per execution | Fewer sources per page; declare `origins:` |
| Raw markup (`&lt;…`) shown in a listing | Data contains HTML and was escaped (correct) | API payload | Ask the API owner for plain text, or an allowlisted rich-text field sanitised at the edge |
| Crawler sees no navigation | Header and footer are fetched client-side (G-12) | `curl` shows `<header></header>` | Edge stitching of nav/footer (`html-stitching.md` section 7) |
| Page not indexed | `*.aem.live`/`*.aem.page` are `noindex` by design; no production domain yet (G-13) | `curl -sI` → `x-robots-tag` | Configure the production domain and its robots.txt |
| Sitemap URLs start with `https://undefined/` | No production host configured. `helix-sitemap.yaml` sets `origin` since `b1e9c29`, but the `*.aem.page` sitemap still showed `undefined` on 2026-12-27 | `curl /sitemap.xml` | G-15 (`ai-crawlability.md`) |
