# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

## 2027-01-01: Spacing after Contact Cards and above Send (verified on branch `feature/forms` at `f2f8626`, uncommitted)

- **`form`, TCS theme:** the first button after a Contact Card gets 40px above it
  (`--space-1000` minus the row gap). The Send spacing rules use
  `form .submit-wrapper[data-id]`, so they outrank the grid's `.field-wrapper[data-id]`
  margin reset (they never applied before).

## 2027-01-01: Submit URL in Universal Editor preview (verified on branch `feature/forms` at `be68ca9`, uncommitted)

- **`form`:** `tcs-utils.js` `inEditor` follows the editor's mode (`window.currentMode` from
  `scripts/form-editor-support.js`) before the page's `adobe-ue-edit` class, which can remain
  while the form is rendered for preview. `useSubmitUrl` attaches always and checks
  `inEditor` on each click. Before, the preview fell back to the AEM submit action and Saved
  Entries' Save Details stayed disabled. Tests: 174.

## 2027-01-01: Form band, thank-you message, focus and hover (verified on branch `feature/forms` at `defb623`, uncommitted)

- **`form`, TCS theme:** the form wrapper has no max width in the TCS theme, so the band and
  its glows span the page (Figma). Dropdown option hover `--color-secondary-hover-background`
  (grey 100). Fields: no focus outline; the line turns `--color-focus-ring` and 2px (error
  colour when invalid), forced colours keep an outline; the global `[aria-invalid]` outline
  (`styles/accessibility.css` 09) is off inside the TCS form.
- **`form`, submit outcome:** `submit.js` and `rules/functions.js` send `form:thank-you` /
  `form:submit-error` to the form; `tcs-submit.js` `showSubmitOutcomes` (run by
  `decorateSite`) clears the form and shows the message under the Submit button
  (`showFormMessage`), also for the Submit URL. AEM's `…guideThankYouPage.html` redirect is
  not followed (`isAemThankYouPage`, tcs-utils.js).
- **`form`, reset:** `form.js` no longer rebuilds the form on reset; the form model is reset
  (`model.reset()`). Models are shared through `tcs-models.js` (no import of the rules engine
  from the site helpers, no import cycle). Tests: 170.

## 2027-01-01: Forms review fixes (verified on branch `feature/forms` at `8aad73d`, uncommitted)

- **`form`, security:** `isSafeUrl` refuses control characters and backslashes and keeps site
  paths on the site's origin (SEC-02). No `innerHTML` with placeholder text in
  `tcs-calendar.js` and `tcs-theme.js` (SEC-01). The thank-you message goes through
  `safeFragment` (allowlisted tags, no attributes but a safe `a[href]`).
- **`form`, decorators:** `decorate` reads the placeholders while the form definition loads.
  `decorateSite` runs the Submit URL first and guards each step (`[form] … could not be
  applied`, no field values); `scripts/form-editor-support.js` calls it after updates,
  renders the whole form again for an update inside Saved Entries and adds its body
  listeners once.
- **`form`, utilities:** `addValidator(wrapper, check)` keeps one check per field wrapper;
  `runValidators(form)` skips hidden and Saved Entries fields. New `formModelOf` (shared by
  submit, conditions and Saved Entries; null for sheet forms, which are no longer polled) and
  `localeRootOf` (placeholders and the Back button's home). `spanOf` removed (use
  `spanOfElement`). Tests: 168.

## 2027-01-01: Contact Card updated (verified on branch `feature/forms` at `d857978`, uncommitted)

- **`form`, Contact Card:** emails and phones one per line; the name in brand blue (the TCS
  theme's Text rules now skip `.contact-card-wrapper`); transparent background; new Card
  alignment (`cardAlignment`, Left / Right; `tcs-layout.js` `cardAlignmentOf`). A Left card
  starts its own row, so Show only if no longer puts it beside its dropdown
  (`tcs-conditions.js`). Cell limit `contact-card` 7. Catalog note and README updated.

## 2027-01-01: Date Input and Date Range merged (verified on branch `feature/forms` at `a969574`, uncommitted)

- **`form`:** Date Input has a site Date type (`dateType`: General date, the default, any
  date; Start date, today or later; End date, after the nearest Start date). The Date Range
  (Start / End) component left the Custom Form Components group and filter `form` (14
  components); its decorator is now `components/date-input`, loaded for every Date Input, and
  still reads fields authored as Date Range. Fixed: a start or end date typed by keyboard was
  cleared while the year was typed (`min` set on every change). Calendar: Shift + Page Up /
  Page Down by year. Governance, catalog note and README updated.

## 2027-01-01: 14 forms components removed (verified on branch `feature/forms` at `76243a0`, uncommitted)

- **`form`:** Checkbox Group, File Attachment, Form Fragment, Form Image, Panel, Radio Group,
  CAPTCHA, Accordion, Modal, Password, Rating, Terms and Conditions, Wizard and Range
  removed (user request): their models, decorators, `integrations/recaptcha.js`, styles,
  runtime code and editor support. Filter `form` and container `form` in
  `component-governance.json`: 15 components. Range left the Custom Form Components group.
  Panels still render (Saved Entries is one).
- **Universal Editor (`universal-editor.md`):** the orphan-rule note re-counted (11 hits,
  all `hideTitle` in forms models); the rule stays off.
- Catalog note, `component-governance.md` and the block README updated; Lighthouse and the
  file count recorded.

## 2027-01-01: forms accessibility review (verified on branch `feature/forms` at `ef5a0fd`, uncommitted)

- **`form`:** errors linked to their fields with `aria-invalid` (site change in the vendored
  `util.js`); Autocomplete setting on Text Input, Email and Telephone
  (`blocks/tcs-content/form/models/form-common/_autocomplete-fields.json`), read as `autocomplete` in `form.js`
  (the core components' export name; the boilerplate read only `autoComplete`); Saved
  Entries fields `aria-required`; calendar buttons named after their field. Catalog note
  and the block README updated.

## 2026-12-31: AEM Forms block (verified on branch `feature/forms` from `tcs-eds` `658db23`, uncommitted)

- **New block `form`** (`blocks/tcs-content/form`, Adaptive Form): vendored from
  `adobe-rnd/aem-boilerplate-forms` `172a99f` with marked site changes, the TCS theme, site
  modules `tcs-*.js` and the site components Date Range, Score, Saved Entries and Contact
  Card. Catalog note added (`catalog-notes.json`); README `blocks/tcs-content/form/README.md`.
- **Decision AD-02 (Proposed)** in `repository-boundaries.md`: the vendored runtime and the
  browser POST to the authored Submit URL; `SKILL.md` points to it.
- **Governance** (`component-governance.md`): TCS Content glob one level deep
  (`../blocks/tcs-content/*/_*.json`); new group Custom Form Components; new container
  `form`; `form` in the `section` and `columns-container` filters; models and filters
  collected with `../blocks/*/*/_*.json`.
- **Validator extension (agreed with the user):** the duplicate check of `model-validator.js`
  also compares the forms view type `fd:viewType`. Adobe's Button, Image, Text and Modal
  are titled Form Button, Form Image, Form Text and Form Modal (user's choice) so no two
  entries share a title.
- **Lint:** `xwalk/no-orphan-collapsible-fields` is off for Adobe's forms models
  (`universal-editor.md` says how to check site models by hand).
- **Function catalog:** `generate-function-catalog.mjs` leaves out the vendored forms
  files (the same files as `.eslintignore`); the form's site files are catalogued.
- **Universal Editor** (`universal-editor.md` section 2): `scripts/form-editor-support.js`
  and the forms models.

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
