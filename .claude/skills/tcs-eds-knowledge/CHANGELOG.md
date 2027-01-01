# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

## 2027-01-01: Gen Carousel Complete to Scroll returns to the first slide (verified on branch `feature/gen-carousel` at `9db59d4`)

- Fix: scrolling the page back up in Complete to Scroll stopped on slide 2. `stepIndex()`
  returned `indices[mid] || current`, so index 0 (the first slide) counted as "none" and the
  current slide stayed. Now `?? current`. New unit tests
  (`test/blocks/tcs-containers/gen-carousel/gen-carousel-scroll.test.mjs`). Verified in the
  preview at 1905x975 with 8 slides: slow and fast scroll, mouse wheel and the previous arrow
  visit every slide in both directions; Allow to Scroll unchanged.

## 2027-01-01: Gen Carousel "Counter between Arrows" enlarged (verified on branch `feature/gen-carousel` at `da09b62`)

- On request, Counter between Arrows is larger than the design: counter 18px
  (`--font-size-scale-4`, was 14px), arrows 24px (was 16px) in 40px buttons (was 24px).
  Still centred; verified at 1280x800 and 375x740.

## 2027-01-01: Gen Carousel "Counter between Arrows" navigation style (verified on branch `feature/gen-carousel` at `99461ef`)

- New Arrow navigation style option `arrows-counter-inline` ("← 01 / 05 → Counter between
  Arrows", per the design screenshot): the counter (14px) between two plain straight arrows
  (16px icon, 24px hit area, no circle), centred below the slides, no dots; hover turns the
  arrow to the action colour; light on Dark / Dark Green / Navy. Manual Scroll only, like the
  other arrow styles. Existing styles unchanged (re-measured). Unit tests 97/97.

## 2027-01-01: Gen Carousel counter controls enlarged (verified on branch `feature/gen-carousel` at `4f7b785`)

- On request, Counter with Arrows is larger than the design: counter 16px
  (`--font-size-scale-3`, was 12px), buttons 44px (`--icon-button-size`, was 32px), arrow
  icons 20px (was 16px). Same placement. Verified at 1896x903 and 375x740.

## 2027-01-01: Gen Carousel Counter with Arrows per the design (verified on branch `feature/gen-carousel` at `cf3c28c`)

- 01 / 05 Counter with Arrows follows the design screenshot: the counter (12px, medium)
  bottom left and two 32px outlined buttons with straight arrows (new `icons/arrow-left.svg`,
  `icons/arrow-right.svg`; `readArrowStyle()` picks `arrow-block` for this style) bottom
  right, 8px apart, aligned with the page content (`--padding-lr`). On an Image slide the
  controls are white over a dark shade rising from the slide bottom (80% black behind the
  controls), replacing the light band. Verified at 1896x903 (matches the design's
  positions) and 375x740; unit tests 95/95.

## 2027-01-01: Gen Carousel image slides fit the screen height (verified on branch `feature/gen-carousel` at `dd1c9f2`)

- An Image slide is never taller than the screen (`--gen-carousel-image-max-height`:
  100svh less the header and, except for Counter with Arrows, the controls below; 16rem
  floor). It keeps filling the width; the top and bottom are trimmed (`object-fit: cover`,
  centred or at `--media-focal-point`). Before, a 16:9 photo at 1543px (868px) ran off a
  684px screen with the arrows below it. Verified at 1543x684, 1440x1200 and 375x740.

## 2027-01-01: Gen Carousel counter readable on image slides (verified on branch `feature/gen-carousel` at `61eaff9`)

- Counter with Arrows: on an Image slide the bar gets the image overlay surface
  (`--color-surface-image-overlay`), so the counter and arrows (text colour) stay readable
  on any photo; before, near-black controls sat directly on dark photos.

## 2027-01-01: Gen Carousel image slides fill the slide (verified on branch `feature/gen-carousel` at `a9e83e2`)

- An Image slide now fills the slide width. The global `main img { width: auto }` never
  enlarges an image, so a photo narrower than the slide (e.g. 900px in a 1543px Full Width
  carousel) left white space beside it. Verified at 375px and 1543px, Full and Fixed Width.

## 2026-12-31: Gen Carousel arrows and dots visible (verified on branch `feature/gen-carousel` at `3eb5a1b`)

- **Fix:** with Arrows chosen the arrows were blank 16x6px buttons and the dots transparent.
  `createIconButton()` (blocks/decorators) now returns `button.button.icon-button`, and
  gen-carousel.css draws the `data-icon` SVG as a mask (new icons `chevron-left`,
  `chevron-right`, `pause`); the ported token names (`--color-bg-brand`,
  `--color-border-neutral-secondary`, ...) are mapped to the TCS tokens on `.gen-carousel`, so
  controls follow theme-dark. `decorateButton()` keeps the button's own classes (the pause
  button lost `gen-carousel-toggle`).

## 2026-12-31: Gen Carousel, one slide per Proxy Image (verified on branch `feature/gen-carousel` at `ad788cc`)

- **Fix:** Proxy Images (and Titles, Texts, Buttons) added one after another made one slide,
  because Edge Delivery puts consecutive default content in one default-content-wrapper; with
  one slide the carousel shows no controls. `componentGroups()` in `gen-carousel-sections.js`
  splits the wrapper per component (editor: by resource markers; published: image, heading
  and button paragraphs are each a component). Empty default content no longer makes an
  empty slide.

## 2026-12-31: Gen Carousel fields per the block description sheet (verified on branch `feature/gen-carousel` at `ad788cc`)

- **Model** (`_gen-carousel.json`, from Block description1.xlsx): Content tab Style (Default,
  `bg-grey`, `bg-dark`, `bg-dark-green`, `bg-navy-color`), Width Type (default Full Width),
  Scroll Behavior (`allow-to-scroll` default, `complete-to-scroll`), Scroll Type (field
  `scrollMode`: `manual-scroll` default, `auto-scroll`), Autoplay interval (2-30, shown for
  Auto), Arrow navigation style (`default` = no arrows, `arrows`, `arrows-counter`),
  Accessible name; Additional tab: the 11 standard Additional properties as `container*`
  fields (same labels, options, defaults and validation). The sheet's Motion is not in the
  standard set. `.eslintrc.js` `xwalk/max-cells` `gen-carousel: 18`.
- **`gen-carousel-sections.js`:** Additional properties become the standard block option
  classes (anchor-*, hide-block, animate-*, padding-*, margin-*; defaults add nothing), so
  `loadBlock()` sets the anchor id; Dark / Dark Green / Navy add `theme-dark`; a width the
  Proxy Section set is replaced.
- **`gen-carousel-controls.js`:** `readNavigationStyle()`, `controlsLayout()` maps the arrow
  styles (Auto Scroll: dots and pause only); 8 unit tests.
- **CSS:** section backgrounds and band padding in gen-carousel.css; placeholder tokens
  `--color-surface-dark-green` and `--color-surface-navy` (Dark) in global.css; Hide block
  hides the section.
- Removed: the unused, unregistered Gen Carousel model copy in `models/`, the `carousel`
  `BLOCK_PATHS` entry, and the catalog/function notes and governance rows left after the
  Carousel block was removed.

## 2026-12-31: Gen Carousel insertable (verified on branch `feature/gen-carousel` at `bc1b5e8`)

- **`gen-carousel`** (TCS Containers, a section type like `columns-container`) can be added
  to the page: `main` filter and governance, `containers.gen-carousel` (every content
  component except sections and containers, per the block description sheet), `BLOCK_PATHS`.
  Its filter listed components that don't exist here (hero, teaser, video, cards).
- **New page-level step** `gen-carousel-sections.js` (`buildGenCarouselSections`, in
  `decorateMain()` and editor-support.js after `buildColumnsSections`): wraps the section
  content in the gen-carousel block; Scroll behaviour, Scroll mode, Arrow style and Width
  become classes; Anchor ID the section id; Hide `hide-block`; interval and accessible name data.
- **Model:** `scrollType` renamed `scrollMode` (`xwalk/no-orphan-collapsible-fields`); 11
  container animation/padding/margin fields removed (tcs-corp values no CSS here styled) to
  reach the section limit; `.eslintrc.js` `xwalk/max-cells` lists `gen-carousel: 12`.
- **`blocks/utils/placeholders.js`:** `getPlaceholders()` now resolves to the `t()` lookup
  gen-carousel.js calls (it returned an object: "t is not a function").

## 2026-12-31: Carousel block (verified on branch `feature/gen-carousel` from `tcs-eds` `develop` `219eb7b`)

- **New component** `carousel` (TCS Content, container block) with item `carousel-slide`
  (image + alt, heading + level, text, button link): previous/next, dots, scroll-snap swipe,
  optional automatic rotation (`classes_autoplay`: off, 5, 8, 12 s) with pause (WCAG 2.2.2,
  APG carousel pattern). Insertable in `section` (appended to the section filter and
  governance); governance `containers.carousel` allows `carousel-slide`. `BLOCK_PATHS` entry.
- Pure logic in `carousel-config.js`, 13 unit tests. Catalog and function notes added;
  `component-governance.md` sections 1-2 brought up to date (they predated the migration round).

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
