# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

## 2027-01-01: Quote image edge no longer shows beside the card (verified on branch `feature/quote` at `0c82507`, not committed)

- **`quote`**: on tablet the card's side edges line up with the image's; at display
  scaling where that edge falls between device pixels (125%, 150%), the image's edge
  showed as a thin grey line along the overlapped part (reported in Universal Editor; reproduced
  locally at 125% / 150%, luminance 218 / 228 instead of 255). The card now paints 1px of its
  own colour around it (`box-shadow: 0 0 0 1px var(--quote-bg)`; dropped in forced colours).
  No layout change. CSS only (`quote.css`).

## 2027-01-01: Quote closing mark follows the quote text (verified on branch `feature/quote` at `aa8c124`, not committed)

- **`quote`** tablet check against Figma (specimen 8525:43449 at 1024): image, card, quote
  text (x 88, 848 wide, 4 lines), attribution, mark columns and glyphs already matched
  within 1px (the rest is the font: Inter is not self-hosted, so text renders in
  `inter-fallback`). The closing quotation mark was a card grid item placed
  attributionClearance above the card bottom, so it matched Figma only with a two-line
  attribution (mid-text without one, beside the attribution with a long one) and it made
  short quote cards taller. It is now `.quote-text::after`, absolutely placed in the
  trailing column from the quote's bottom (clearance - 40 - two Heading 4 lines), so it
  sits on the quote's last line at every width; the Figma case renders exactly as before.
  No line is drawn by the Quote CSS; in Universal Editor edit mode a Columns Container
  column shows a dashed outline (editor only, left as is). CSS only (`quote.css`).

## 2027-01-01: Quote BG Color on the whole block (verified on branch `feature/quote` at `9ca740f`, not committed)

- **`quote`**: BG Color (`bg-white`, `bg-grey`, `bg-dark`) and its global theme class
  (`theme-light` / `theme-dark`) are now on the block (`classesOf`), not on the card;
  `cardClassesOf` returns only `quote-has-marks`. As in the Figma frame (component fill =
  card fill), the colour fills the whole block with the component's outer padding (top /
  bottom / lr: desktop 120 / 120 / 80, tablet 40 / 24 / 24, mobile 0 / 12 / 0 with an
  image), and the card has the same colour (`--quote-bg`) so it blends in while still
  covering the image. A Quote directly in a section spans the section edge to edge (the
  wrapper's LR Padding and 1440px cap move into the block; in a Fixed Width section the
  content keeps the cap). In a Columns Container column the frame adds no side padding.
  Image, card and content sizes unchanged. Property name and values unchanged.

## 2027-01-01: Quote mobile widths match Figma (verified on branch `feature/quote` at `90cef61`, not committed)

- **`quote`** with an image, directly in a Fixed Width section: on mobile (below 37.5rem)
  the section wrapper's LR Padding (16px each side) is removed, because Figma's
  `Text-Image-Overlap/lr` is 0 on mobile. At 402px: image 402, card 378 (inset 12), quote
  content 272, as in Figma (was 370 / 346 / 240). Tablet and desktop get the LR Padding
  back (lr 24 / 80). Full Width sections, Columns Container columns and Quotes without an
  image are unchanged. CSS only (`quote.css`).

## 2026-12-31: Quote Image-Bottom slight overlap (verified on branch `feature/quote` at `e7c8f01`, not committed)

- **`quote`** with Image Position (Mobile) Bottom: on mobile and tablet the card comes first
  and its bottom edge overlaps the image's top by only Space/600 (24px) instead of the full
  Figma overlap (204 / 180). Figma has no Image-Bottom specimen; 24px chosen by the
  resource. Image heights (390 / 440), card widths and padding, Image Position (Mobile)
  Top and desktop are unchanged. CSS only (`quote.css`).

## 2026-12-31: Quote SVG quotation marks (verified on branch `feature/quote` at `5b37581`, not committed)

- **`quote`** draws its quotation marks with the SVG icons `icons/quote-open.svg` and
  `icons/quote-close.svg` (added in `5b37581`) as CSS masks in Text/Testimonial quote, so
  they follow the card theme (Blue 600 on White/Grey, Blue 200 on Dark) and use CanvasText
  in forced colours. Mark boxes, columns, glyph size and position match the former text
  marks and Figma (31.125 of 96 wide, 21.2 of 96 inset). CSS only (`quote.css`); no model,
  JS or layout change.

## 2026-12-31: Quote Display Quotes toggle (verified on branch `feature/quote` at `2679c98`, not committed)

- **`quote`** has a new Content-tab toggle **Display Quotes** (`displayQuotes`, boolean,
  default `true`) right after Quote. Off: the card gets no `quote-has-marks` class, so both
  CSS quotation marks and their columns go and the text uses the full card width; typed
  marks are then kept as authored. Missing, empty or unknown values count as on (existing
  Quotes keep their marks); the text "false" is off (`quote-config.js` `flag()`). The marks
  class was renamed from `quote-has-text` to `quote-has-marks` (Quote only). No SVG icons,
  overlap or other layout change.

## 2026-12-31: Quote block matched to Figma (verified on branch `feature/quote` at `1914bed`, not committed)

- **`quote`** follows Figma "Text & Image Overlap" (7813:14136) and its
  `Breakpoints/Text-Image-Overlap` variables: card (`div.quote-card`) with CSS quotation
  marks (Display 1, Text/Testimonial quote; typed marks not repeated), Heading 3 quote and
  Heading 4 attribution at weight 500; image heights 390/440/869 and overlaps 204/180/204.
  BG Color now styles the card only (block transparent). Quote field optional; Content tab
  descriptions rewritten. Shared Additional properties unchanged.

## 2026-12-31: Quote block (verified on branch `feature/quote` from `tcs-eds` `develop` `219eb7b`, not committed)

- **New component `quote`** (TCS Content, resource: Madhumita): key-value block with the
  requirement sheet's property names (`quote`, `authorName`, `authorDesignation`, `image`,
  `imageAlt`, `imagePosition`, `imagePositionMobile`, `bgColor`), the shared Additional
  properties tab, and two Quote-only options shown when an animation is chosen:
  `motionSpeed` (`motion-fast` 300ms / `motion-slow` 900ms) and `animationTrigger`
  (`motion-on-load`). Allowed in `section` and `columns-container` (filters and governance,
  appended in order). Catalog and function notes added; `quote-config.js` unit-tested.
- Agreed deviations from the sheet: shared Additional properties names kept (`classes_*`),
  desktop breakpoint 75rem (not 1024px), BG Color Dark Green and Navy not offered yet,
  parents Panel Container and Gen Carousel don't exist yet.

## 2026-12-31: conditional page properties (verified on branch `feature/page-property` from `tcs-eds` `88184dd`)

- **`proxy-page`:** Feature Type, Featured Image and Featured Priority have the condition
  `featured === true` (commit `6e338c6`); Universal Editor hides them until Featured is on.
  Hidden fields keep saved values, which still render as metadata.
- **`proxy-page`:** Navigation Path, Footer Path, 404 Path, AEP DC SDK Script, Region,
  Country and Language have the condition `page-type === "home"` (site settings, shown
  only on the home page).
- **Tried and reverted: Content Type filtered by Page Type** (`e2eaca1`, reverted in
  `88184dd`). A `select` can't filter its own options; conditions only show or hide a
  field, and field names must be unique. So the filter needed one dropdown per Page Type
  (`content-type-article`, …), and the delivered HTML then had
  `<meta name="content-type-article">` instead of `content-type`. The user wants one
  `content-type` tag, so Content Type is one dropdown with all 22 options again. A
  filtered list with one stored name needs a custom field (Universal Editor extension,
  App Builder) or an edge function to rename the tag at delivery.

## 2026-12-31: page properties mapped to standard tags (verified on branch `feature/page-property` from `tcs-eds` `e56daa0`)

- **`proxy-page`:** the four robots fields became one `robots` multiselect (written by
  Edge Delivery as `<meta name="robots">`); OG Image and Twitter Image became one share
  image `image` (+ `image-alt`), which Edge Delivery uses for `og:image`,
  `og:image:secure_url`, `og:image:alt` and `twitter:image`. OG Title / Description,
  Twitter Card / Title / Description removed: only metadata named `og:title`,
  `twitter:card`, … overrides those tags, and AEM page properties can't have `og:` /
  `twitter:` names. Source: `adobe/helix-html-pipeline` `src/steps/extract-metadata.js`
  (main, read 2026-12-31). 30 TCS fields. Delivered output still to be checked on a
  previewed page.

## 2026-12-30: page properties (verified on branch `feature/page-property` from `tcs-eds` `5254426`)

- **Validator extension (agreed with the user, `CORE-10`): `adobeFieldOverrides`.** A proxy
  may change how an Adobe field is shown (`component`, `label`, `description`,
  `placeholder`), never how it is stored (`name`, `valueType`, `multi`): a field reference
  plus those keys (`model-composer.js` `FIELD_OVERRIDE_KEYS`), approved per model and field
  with a reason in the manifest. The validator fails on unapproved, unused or storage
  overrides and warns when Adobe ships the same value. Negative cases checked by hand (no
  unit-test harness for the validator). Documented in the shared README, `proxy-overlays.md`
  (4.2a), `proxy-checklist.md` and the coding standards (`UE-01`, project baseline).
- **`proxy-page`:** Description is a multi-line `textarea` (first `adobeFieldOverrides`
  entry); 38 TCS page fields added (`tcsExtensions`) from the requested list, renamed to
  lower case with hyphens as in tcs-corp (`nav`, `footer`, `error-page`, `page-type`,
  `hide-header`, …): the requested `teaserTitle`, `ogTitle`, `twitterTitle`, `pageType`,
  `contentType`, `featureType` broke `xwalk/no-orphan-collapsible-fields`. `text-area` →
  `textarea` and `date` → `date-time` (`valueType: date`), the supported field types.
  Region, Country, Language: one placeholder option each. Page README and catalog notes
  updated; catalogs regenerated.
- **`proxy-page` help texts:** the 16 field descriptions rewritten for authors (what the
  field is for, "If empty, the page Title will be used as a fallback", "Site setting: set
  it on the site's home page only"); developer notes removed. Names, types and defaults
  unchanged.
- **`proxy-page` tabs tried and reverted:** grouping the page properties in eight tabs
  (with a validator rule letting TCS tabs come before Adobe's fields) was reverted on
  request: Universal Editor shows that many tabs as a dropdown, one group at a time, and
  authors should see every page field in one panel. Page properties stay without tabs.

## 2026-12-29: Design System V2 global styles rebuilt (verified on branch `feature/tcs-design-system-v2-styleguide` from `tcs-eds` `ae87e57`)

- **`styles/global.css`** regenerated from the nine Figma V2 variable collections
  (260 variables, 506 mode values; 475 implemented, 31 not CSS values or unresolved) in
  17 numbered sections. 288 custom properties (was 152): none removed, old names kept
  (section 17 aliases). Intended visible changes: Dark Surface/Panel Blue/950 (was Grey 900),
  `--spacing-large` 20/40/40px (no consumers), Heading 5 tablet 22/26px, -0.2px.
- **`styles/block-options.css`**: header maps the "Additional Properties" worksheet;
  `--animation-easing` uses `--motion-easing-standard` (same value). "Slide In" not
  implemented (no definition, no model option).
- `css-design-system.md` updated.

## 2026-12-28: Header and Footer insertable in sections (verified on branch `feature/structure-blocks-in-sections` from `tcs-eds` `5552fc6`)

- **`header`, `footer`** (TCS Structure) are allowed in `section` and `columns-container`
  (governance, both filters, new `_header.json` / `_footer.json`). Loop guard (a detached
  block, i.e. inside a fragment, renders nothing), null-checked fragments (R-01, R-02
  resolved), section Header with its own nav id, landmark label, inline menu, no scroll
  lock; Escape acts on the focused menu. Header CSS scoped to `.header` (site header
  unchanged, verified by computed-style comparison).
- **`check:section-model` 7b** (agreed, CORE-10) also accepts `tcs-structure`
  components: `block-development.md` section 4, `universal-editor.md`.
- Catalog and function notes updated; `project-baseline.md` R-01 / R-02 resolved.

## 2026-12-27: Columns Container defaults to Tablet (verified on branch `fix/columns-default-tablet` from `tcs-eds` `95cbb9f`)

- **`columns-container`:** "Side by side from" now defaults to Tablet (37.5rem) for new
  containers and when no value is set; Desktop (and the source value "large") keep 75rem.
  Catalog purpose and limitations updated.

## 2026-12-27: migrated blocks from tcs-corp (verified on branch `feature/migrate-tcs-corp-blocks` from `tcs-eds` `bd0d4a5`, source `tcs-corp` `e160bec`)

- **New components** (catalog and notes): `columns-container` (a section type), `column-break`,
  `embed` (tcs-containers); `modal`, `separator` (tcs-content). `function-catalog.md` now
  lists 109 runtime functions (was 69) with notes for every new one.
- **R-11 resolved:** the agreed `check:section-model` 7/7b extension. Updated
  `block-development.md` section 4, `SKILL.md`, architecture, component governance,
  troubleshooting, onboarding, the new-block checklist, `VALIDATION-REPORT.md` (G-01, and
  G-03/G-04 partly resolved), and in the coding-standards Skill: `SKILL.md`,
  `project-baseline.md`, `universal-editor.md`, `agent-workflow.md`.
- **`isEditor()` exported** from `scripts.js`: `utilities.md` (inventory and duplication)
  and `javascript-standards.md` JS-03.
- **First unit tests** (`node --test test/`): `testing.md` in both Skills.
- **`decorateMain()` / `applyChanges()`** call `buildColumnsSections()` (notes updated);
  **`autolinkModals()`** is new in `loadLazy()`.

## 2026-12-27: decorators and shared utilities (verified at `tcs-eds` `b1e9c29`, `tcs-edge-function` `a84074d`)

- **New references:**
  - `decorators.md`: the page lifecycle (diagram, measured trace, Universal Editor
    re-decoration), page, section and block decorator development, idempotency, static
    HTML vs decorators, and decorators on dynamic (edge-composed) data.
  - `utilities.md`: the reuse → extend → create decision; the inventory by category
    A–D (runtime) plus build-time; the function standard; placement; known duplication;
    Edge Function utilities (category E); testing; preventing breaking changes.
  - `function-catalog.md` (generated): 69 runtime functions with 20 facts each, and
    64 build-time functions.
- **New scripts:** `generate-function-catalog.mjs` (with `--check` and `--stdout`) and
  `function-notes.json`.
- **New templates:** `decorator-checklist.md`, `utility-checklist.md`. Four new items in
  `code-review-checklist.md`.
- **`SKILL.md`:**
  - 12-step workflow;
  - routing for decorator and utility requests;
  - new facts: the `aem.js` loaders are unused; decorate once per element; `decorateMain`
    runs on fragments and on editor updates.
- **Updated:** architecture, block development, block variations, section development
  (5a: how the section decorator works), proxy overlays (4.5: runtime decoration),
  testing (section 9: decorator and utility checks), troubleshooting, onboarding (topics
  17–18, exercises 9–10), knowledge maintenance, repository structure, AI crawlability,
  README, `agents/ui_metadata.yaml`.
- **Catalog:** 28 facts per component. New: lifecycle stage, decorator dependencies,
  utility dependencies (derived from imports) and shared function usage (derived).
- **`check-knowledge.mjs`:**
  - also runs the function catalog check;
  - accepts `file:line` references;
  - treats the proposed `scripts/dom-helpers.js` as expected-missing.
- **Validation round 3:** scenarios R3-1 to R3-8 (`VALIDATION-REPORT.md`).
  - One generator defect was found and fixed (JSDoc description ran into `@example`).
  - New gaps G-22 to G-26; G-15 updated.

## 2026-12-27: two repositories, Edge Functions, crawlability, accessibility (verified at `tcs-eds` `1b4a531`, `tcs-edge-function` `a84074d`)

- Decision AD-01 recorded: static code in `tcs-eds`, dynamic code in `tcs-edge-function`,
  public content in the initial HTML.
- **New references:** `repository-boundaries.md` (static/dynamic decision engine),
  `static-eds-native-html.md`, `html-stitching.md`, `ai-crawlability.md`,
  `accessibility.md` (WCAG 2.2 AA for all code), and
  `examples/edge-composition-prototype.md`.
- **Rewritten:** `dynamic-edge-functions.md` (was `dynamic-integrations.md`).
  - Removed the earlier guidance that allowed public business data from browser API
    calls.
  - Edge Function platform facts, repository layout and standards added.
- **Renamed:** `testing-standards.md` → `testing.md` (adds Edge Function, crawler and
  accessibility checks); `block-development-checklist.md` → `new-block-checklist.md`;
  `proxy-extension-checklist.md` → `proxy-checklist.md`.
- **New templates:** `static-dynamic-decision.md`, `edge-function-checklist.md`,
  `crawlability-checklist.md`. Classification and repository columns added to the new
  block, code review and implementation report templates.
- **`SKILL.md`:** 11-step workflow (classify and route before code), routing for dynamic,
  private, crawlability and accessibility requests.
- **`block-development.md`:** 20 steps. **Onboarding:** both repositories and seven
  exercises. **Architecture:** delivery flow today and target.
- **Catalog:** 24 facts per component. New: repository, static/dynamic, Edge Function
  dependencies, API dependencies (detected `fetch` calls), crawlability.
- **`check-knowledge.mjs`:** checks `tcs-edge-function/<path>` mentions against a clone
  (`TCS_EDGE_FUNCTION_DIR`).
- **Validation round 2:** 8 scenarios plus the local composition run D2
  (`VALIDATION-REPORT.md`).
  - Two prototype defects were found and documented: the origin's `surrogate-control`
    (2 days) leaking into composed pages, and a skipped heading level.
  - Gaps G-11 to G-21 recorded.

## 2026-12-27: initial knowledge base (verified at `635bf3c`)

- SKILL.md, README, 14 references, 5 templates, `agents/ui_metadata.yaml`.
- `scripts/generate-catalog.mjs` + `catalog-notes.json`: generated catalog of 9 components (TCS Proxy: text, title, image, button, section, page; TCS Containers: fragment; TCS Structure: header, footer; TCS Content: empty).
- `scripts/check-knowledge.mjs`: self-check (catalog current, paths, npm scripts, rule ids, links).
- Adobe baseline `941e2bcbf088bb3c282453eb352ef95ec47d39df`; `compare:proxy-models --ref main` reported no differences on 2026-12-27.
- Validation: 7 scenarios, see `VALIDATION-REPORT.md`. Corrections made from it:
  `classes*` fields count as one cell (not zero); reserved field-name suffixes and the
  orphan rule documented; select defaults are validated only in proxy models; section
  check count no longer hard-coded; overflow console check added to troubleshooting.
