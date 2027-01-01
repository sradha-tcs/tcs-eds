# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

## 2027-01-01: Audio Clip accepts only .mp3, .m4a, .ogg and .wav (verified on branch `feature/naveen` from `tcs-eds` `268dd28` + uncommitted changes)

- **Why not field validation:** Universal Editor's `aem-content` picker supports only
  `validation.rootPath`; `regExp` and `customErrorMsg` exist for `text` fields only, and no
  field type can filter file types (Adobe field-types reference). User chose to keep the
  picker and flag a wrong file on the block.
- **Block:** `isAudioFile()` / `extensionOf()` (pure, unit-tested) check the extension,
  case-insensitive, without query or hash. Another file renders nothing on the page; in
  Universal Editor the block shows a red message (`p.audio-clip-invalid`, `role=alert`)
  naming the file and the allowed formats. The red (`#b3261e`, 6.5:1 on white) is a
  block value: global Status/Error is grey and Figma has no error state.
- **Dialog:** the Audio file help text lists the formats and the error.

## 2027-01-01: Audio Clip Lighthouse check (verified on branch `feature/naveen` from `tcs-eds` `4ced605` + uncommitted changes)

- **Thumbnail `<img>` gets `width`/`height`** (160, the square rendition; CSS sets the shown
  size), fixing Lighthouse "unsized-images".
- **Local Lighthouse 13** (a full test page with two Audio Clips, local dev server):
  mobile and desktop Performance 97-100, Accessibility 100, Best Practices 100, SEO 100
  without `is-crawlable`. That audit fails on every preview (`robots.txt` `Disallow: /`
  on localhost and `*.aem.page`), as do unminified CSS/JS and cache audits of the dev
  server; the forced reflow is `scripts.js` `loadEager` (`window.innerWidth`), not the block.

## 2027-01-01: Audio Clip Speed border matched to Figma (verified on branch `feature/naveen` from `tcs-eds` `df5171e` + uncommitted changes)

- **Speed box dashes** are drawn with four repeating gradients, because a CSS `dashed`
  border draws short dashes: 4px dashes and gaps on mobile (Figma 4/4), 5px on tablet
  and desktop (`--border-width-500`; Figma 5.4/5.4), 1px line (Figma 1.35px). The line
  comes out of the padding, as Figma strokes don't add to the box (56px tall on
  desktop). Forced colours: a plain dashed `ButtonText` border.
- **80% opacity** on the whole Speed box, as in Figma: a block value
  (`--audio-clip-speed-opacity`), since global styles have no opacity token (user rule:
  values missing from `global.css` go in the block CSS; never edit `global.css`).

## 2027-01-01: Audio Clip title and description, Select Audio removed (verified on branch `feature/naveen` from `tcs-eds` `7178d93` + uncommitted changes)

- **Title and description** above the card, as in the Figma header-body-text lockup
  (8842:10768): `audioTrackName` is a `text` field again, shown as `<h2>` in the Heading 2
  sizes (28 / 32 / 40px) in Medium, with no level dropdown (user choice); the new
  `audioDescription` is `richtext`, Text/Secondary, 14/20, 16/24, 18/28. 12px between
  them, 40px above the card.
- **Select Audio removed**, with the bundled `audio/audio-1.mp3` (7.1 MB) and
  `codeAudioFileOf`: audio comes from AEM Assets only, so Audio file is required again.
- **Fields renamed for max-cells 4:** the file and thumbnail are grouped in one cell
  (`audio_filePath`, `audio_thumbnail`, `audio_thumbnailAlt`, as in Embed). Audio Clips
  authored before keep their values under the old names and must be re-authored.

## 2027-01-01: Audio Clip title is rich text (verified on branch `feature/naveen` from `tcs-eds` `69df19f` + uncommitted changes)

- **`audioTrackName`** is a `richtext` field (was `text`). The block keeps the authored
  paragraphs, bold, italic and links in `div.audio-clip-name` above the card, in the
  Heading 5 style; the player's accessible name is the title's plain text.
- **Audio link** is read from the first row only, so a link in the title is never taken
  as the audio file.

## 2027-01-01: Audio Clip total time, no hover, Figma sizes (verified on branch `feature/naveen` from `tcs-eds` `d34cf34` + uncommitted changes)

- **Total time before Play:** the audio's metadata loads when the block comes near the
  viewport (`preload` switches from `none` to `metadata`), so the time reads `0:00 / 19:38`.
- **No hover or pressed styles** (the design defines none): the controls are plain
  buttons and a plain link, not the global `.button` classes; only the focus ring is kept.
- **No mute icon:** the Figma library has none, so `speaker-mute.svg` was removed; mute
  still works and its state is `aria-pressed`. **Pause** now shows the Figma "Pause circle"
  icon (`icons/pause-circle.svg`, node 7864:20175, user choice); the drawn `pause.svg` was removed.
- **Sizes per Figma frame:** mobile 20px download/share 4px apart, 14px skips 12px apart,
  16px speaker, 24px gaps, waveform 60px (4/12 inset); tablet and desktop 32px icons, skips
  40px apart, Play icon 30px, Speed text 20/30 on tablet and 22/32 on desktop.

## 2027-01-01: Audio Clip forward fix and title (verified on branch `feature/naveen` from `tcs-eds` `56e1298` + uncommitted changes)

- **Forward jumped back:** on a server without range requests the browser can't seek and
  restarts the file from 0 (reproduced locally; the branch preview does answer 206). On the
  first seek a 2-byte range request now checks the server; a 200 answer is the whole file,
  which then plays from memory (blob URL). Seeking never restarts the file.
- **Track name** is visible again, above the card (user choice), Heading 5 style on a `<p>`
  in the section's text colour; the card styles moved to `.audio-clip-player`, which gets
  `theme-light` (the block itself stays transparent).

## 2027-01-01: Audio Clip styles matched to Figma (verified on branch `feature/naveen` from `tcs-eds` `70f93a3` + uncommitted changes)

- **Dark Mode is the Figma card:** `--color-black` card, `--color-text-on-media` text and
  icons, Action/Primary Play button (the block gets `theme-light`, so the action roles keep
  the Figma values in any section; it no longer uses `theme-dark`, whose blue-950 card and
  blue-400 button didn't match). Light Mode: `--color-surface-canvas`, text primary.
- **Speed:** dashed 1px border in the text colour, no fill, square corners, 14px mobile /
  22px desktop (sum of tokens: global Body 1 is 18px). **Waveform:** 62 white 1px lines at
  every width. **Sizes:** Play 48 / 88px, waveform 52 / 108px, mobile icons 16px (Figma),
  desktop icons 32px; the 88/108/52/22 values are sums of tokens.
- **Track name** is visually hidden (the Figma card has no title; the page title is
  authored outside). **Rewind/Forward** are no longer disabled before the first Play.

## 2026-12-31: Audio Clip block, phase 2 (verified on branch `feature/naveen` from `tcs-eds` `106a26b` + uncommitted changes)

- **`audio-clip` (TCS Content):** the player card from Figma (Audio Clip 8842:10397) on a native
  `<audio preload="none">`: Play/Pause, Rewind/Forward by `skip-*` (number drawn in the
  arrow icon), waveform with a range slider over it (`aria-valuetext` in words),
  elapsed/total time, mute, speed (1, 1.25, 1.5, 2, 0.75), download link, static share icon.
  Style classes map to the global `theme-dark` / `theme-light`. One clip plays at a time.
- **Select Audio:** `audio-1` plays `blocks/tcs-content/audio-clip/audio/audio-1.mp3`
  (48 kbps mono, 7.1 MB: the original 18.9 MB is over the 10 MB Code Sync limit per ref).
- **Pure logic** in `audio-clip-config.js`, unit-tested
  (`test/blocks/tcs-content/audio-clip/audio-clip-config.test.mjs`).
- **Icons:** `backward.svg` / `forward.svg` (the Figma arrows without the baked-in "20"),
  `pause.svg` and `speaker-mute.svg` (derived: the Figma library has no pause or mute icon).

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
