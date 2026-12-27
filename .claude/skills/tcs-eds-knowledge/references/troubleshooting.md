# Troubleshooting

Each entry gives the symptom, the likely cause in this repository, how to confirm it and
the fix. Verified against the code on 2026-12-27 at `635bf3c`; items marked
(observed) happened during this project.

## Blocks and loading

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Block renders as raw rows, no styling | Missing from `BLOCK_PATHS`, so the loader requests `/blocks/<name>/<name>.js` (404) | Network tab: 404 for the block JS/CSS; `data-block-status` still `loaded` (loadBlock catches errors) | Add `<name>: '<group>/<name>'` to `BLOCK_PATHS` in `scripts/scripts.js` |
| Console: `failed to load module for <name>` | Exception in `decorate()` or a bad import path (grouped blocks need `../../../scripts/…`) | Stack trace in the console | Fix the import or guard optional elements (`ARCH-11`) |
| Block CSS 404 although JS works | `<name>.css` doesn't exist | Network tab | Create the file (it may be empty). `loadCSS` rejects on 404 |
| Block is undecorated inside a fragment | Fragment content is decorated with `decorateMain` + `loadSections` from `scripts.js`. A block that imports `loadBlock` from `aem.js` ignores `BLOCK_PATHS` | Search the imports | Import the loaders from `scripts/scripts.js` |
| Header or footer missing; console `Cannot read properties of null` | Nav/footer fragment returned 404, or the nav has no first section (R-01, R-02) | `/references/header-references/nav.plain.html` (or the `nav` metadata path) | Publish the nav/footer page; the code fix is a separate approved change |
| Header crashed after the nav button changed (observed, fixed in PR #5) | Brand link wrapped as a button: `p.button-wrapper` instead of `p.button-container` | n/a | `header.js` uses `closest('.button-wrapper, .button-container')`, null-safe |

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
| `check:section-model` FAIL "Proxy filter = OOTB filter …" after adding a block to `section` | Risk R-11 | `block-development.md` section 4 |
| "component-*.json is up to date … run npm run build:json" FAIL | Sources changed without a rebuild (the hook skips `*.model.json`, R-07) | `npm run build:json` |
| PR check `aem-psi-check` "provide test url" (observed) | PR body lacks the test URL | Add `URL for testing: https://<branch>--tcs-eds--sradha-tcs.aem.page/` |

## Layout and styling

| Symptom | Likely cause | Confirm | Fix |
|---|---|---|---|
| Content touches the screen edge | Full Width section: blocks get no gutter by design | `.full-width` on the section | Use `.content-layout` inside the block |
| Content wider than 1440px | Element outside the section wrappers, or `max-width` overridden | Computed `max-width` on `main > .section > div` | Remove the override; Fixed Width is the default |
| Horizontal scrollbar on mobile | Fixed widths, negative margins, `100vw`, wide media | At 320px, list elements past the viewport in the console: `[...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)` | Use `%`/`rem`, `.media-constrained`, `min-width: 0` in grids |
| Wrong colours in a dark section | Hard-coded colour or a primitive token in block CSS | Computed colour vs `--color-text-primary` | Use role tokens |
| Highlight section turned white | `bg-light-panel` painting over `.highlight` | Classes on the section | Keep `:not(.highlight)` in `proxy-section.css` |
| Anchor target hidden under the header | Heading `scroll-margin-top` (2.5rem) is smaller than the 4rem header (R-13) | Navigate to `#id` | Sections use `--sticky-header-offset`; the fix for headings is a separate change |
| Text flashes in Arial | Inter isn't self-hosted (R-04) | Network: no Inter font request | Not fixed; needs a design decision |
| Image blurry | Rendition smaller than display size × DPR | `currentSrc` and natural width | Larger breakpoints in `createOptimizedPicture`, or a larger asset |
