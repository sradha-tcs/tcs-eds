# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

## 2027-01-02: Corporate Actions matches Figma only (branch `feature/5-blocks`, after `ac3e04e`)

- Back to the Figma TCS Design System V2 `8826:12711` behaviour, without the tcs.com additions of `ac3e04e`: the Year dropdown, the always-visible Filters row (the chosen year and month chips, multi-select) with the round clear-filters button, date | title | download rows in the authored order with download links, and 15 per page by default. Removed the Year panel (More / Less, Apply Filters), the removable applied chips, the results count, the newest-first sort, the new-tab links and the Labels tab. `corporate-actions-config.js` has `monthName` again instead of `compareNewestFirst` / `VISIBLE_YEARS`.
- High-contrast mode: the chevron rule is split out of `:is()` (a pseudo-element is not allowed there).

## 2027-01-01: Corporate Actions matches Figma and works like tcs.com (working tree on `feature/5-blocks`, after `08fe074`)

- Look: Figma TCS Design System V2 `8826:12711`: title in Heading 1 style (new Title type `heading1`, the new default; rendered as an h2), an underlined Year button, pill chips, a round funnel button that clears the filters (replacing the Clear Filters link), rows date | title | download with Border/Strong lines, and Previous / pages / Next pagination.
- Behaviour: tcs.com `investor-relations/view-all-corporate-actions`: the Year button opens a panel of year tags (multi-select, first 5 then More / Less), Apply Filters (disabled until the choice changes) and Clear; Escape or a click outside closes it without applying. Applied years show as chips with an x that removes them, with the clear-all button; "N results" count; rows newest first; PDFs open in a new tab. Kept from Figma: numbered pages (tcs.com has a page picker), no PDF badge, no mobile Filter modal.
- Model (additive): items get an optional Date (`date-time`, fourth cell; Year is no longer required and falls back to the Date's year); the block gets Items per page (10 default, 15, 20, 25, All) and a Labels tab (Apply Filters, More, Less, Remove, Result / Results, No results, New tab, Previous, Next, Pages). Existing three-cell items and `h2` titles render as before.
- `corporate-actions-config.js`: `headingTag`, `normalizeItemsPerPage`, `parseDate` (UTC, no time-zone shift), `formatDate` ("17 Aug 2026"), `compareNewestFirst`, `pageWindow`, `VISIBLE_YEARS`. Built-in icons `icons/download.svg`, `icons/filter.svg`; authored Download / Filters icons still replace them.
- `styles/global.css`: `--corporate-actions-text-font-size` / `-line-height` (Figma Body/Inter-18, 18/28 from 600px; Body 2 on mobile [extension]), as the global Body 2 token is 16/22.

## 2027-01-01: Corporate Actions block (branch `feature/5-blocks`, uncommitted)

- Added the static `corporate-actions` content block in `blocks/tcs-content/corporate-actions/`
  with the workbook heading, year/filter labels, DAM/download/filter/reload icon fields,
  additional properties and animation fields.
- Added the `corporate-actions-item` repeating item model (`Year`, `Document Title`, `PDF`)
  and a native year filter, clear action and accessible PDF download list.
- Registered the block in `BLOCK_PATHS`, the section and Columns Container filters, and
  component governance. The implementation is crawlable and makes no DAM/API request.

## 2027-01-01: Proxy Text RTE controls (branch `feature/5-blocks`, uncommitted)

- Added Universal Editor RTE text-colour and left/center/right paragraph-alignment controls
  to the Proxy Text filter. Existing Style tab fields remain block-wide and unchanged;
  maximum width and word animation remain in the Style tab.
- Updated the Proxy Text authoring documentation, test expectations and catalog notes.
- RTE output persistence and published appearance still require Universal Editor and
  preview verification.

## 2026-12-31: Panel Block (verified on branch `feature/panel-block` from `tcs-eds` `658db23`, uncommitted)

- **New block `panel-block`** (`blocks/tcs-content/panel-block/`, TCS Content, static): Panel
  Items (`panel-item`: Title, Description = panel ID, Active Panel) shown as tabs
  (horizontal / vertical) or an accordion (one open, `<details name>`). Allowed in the
  section filter and `columns-container`, appended at the end of both lists and governance;
  governance container `panel-block` → `panel-item`. Registered in `BLOCK_PATHS`.
- **`panelVariant`** instead of the Excel name `panelType`: `xwalk/no-orphan-collapsible-fields`
  treats a `…Type` suffix as a collapsed field of `panel`. The accordion value is `accordian`
  (Excel spelling).
- **Universal Editor updates:** `editor-support.js` decorates the new block while the old copy
  is still on the page; panel ID de-duplication ignores elements of the same
  `data-aue-resource`, so IDs stay the same after an edit (reproduced, fixed, retested).
- Panel content (a Text field) is deferred: block items can't hold components.
- **Fix (`3c3629e` follow-up): a just-added Panel Item was invisible in Universal Editor.** Its
  Title is empty, the item was skipped and its row (with the instrumentation) removed, so it
  was neither on the canvas nor in the content tree. In the editor (`isEditor()`) untitled
  items now show as "Untitled Panel Item"; published pages still skip them.
- **Panel Item dialog:** the "Tab" heading was removed (`bdb8c3e`); tab fields store nothing.
- **Active tab indicator:** a 2px line in `--color-text-primary` (`--border-width-200`, padding
  reduced by 1px so the height stays the same) besides the darker text. Before, the state was
  shown by colour only (2.5:1 light, 1.59:1 dark between active and inactive), a WCAG 1.4.1
  risk. Verified: 19.56:1 light, 16.45:1 dark, visible in forced colours, no layout shift.
- **Vertical tabs on every screen size:** the tab list is left of the content on mobile and
  tablet too (before: stacked above, full width, below 75rem). Column `fit-content(50%)`,
  `fit-content(33%)` from 75rem, so the content keeps room at 320px with 200% text
  (1.4.4 / 1.4.10). Orientation field note updated to match.

## 2027-01-01: Panel Block quality pass (branch `feature/panel-block` from `f5508d3`)

- **Accordion value `accordion`** (was `accordian`); the dialog label stays "Accordian" (Excel
  text). `resolveConfig` still reads `accordian` as accordion (Map alias), so blocks saved
  with the first value keep working. Class `.panel-block.accordion`.
- **Hidden tab panels get `aria-hidden="true"`:** `hidden="until-found"` keeps the panel box,
  which left empty tabpanels in the accessibility tree (checked with CDP
  `Accessibility.getPartialAXTree`). Now only the selected panel is exposed; Find in page
  (`beforematch`) still selects the tab.
- **`bindTabEvents()`** split out of `buildTabs()` (all functions ≤ 45 lines).
- **Lighthouse local-only losses explained and measured:** the local CLI serves drafts without
  `<!DOCTYPE html>` and with Adobe's default (blocking) robots.txt. Through a relay that adds
  the doctype, gzip and an allowing robots.txt (as production does), the test page scores
  100/100/100/100 on mobile and desktop (two runs each).
- **Description is panel content, not an ID** (user decision): the Panel Item's Description
  is shown as `p.panel-block-description` inside the tab panel or the accordion body (Body 1
  text from the page). Its ID validation and deep-link note were removed; new note: "The
  text shown inside this item: …". IDs come from the Titles only; `normalizePanelId` was
  removed. Deep-link rules are to be decided later. An item without a Description opens
  without an empty gap (`.panel-block-body:empty`).
- **Fix: tab Descriptions were filed under the Panel Block in the Universal Editor content
  tree.** The item's instrumentation was on the tab button, but the Description is in the
  tab panel, so the editor attached it to the nearest resource, the block (inline edits
  would also have been saved to the block). Now, as in Adobe's
  `aem-block-collection-xwalk` Tabs, the tab panel carries the item's instrumentation and
  the tab button has none (Title edited in the properties panel). Selecting an item
  (`aue:ui-select`) shows its tab or opens it, and an editor update keeps the item shown.
  Published markup unchanged.
- **`VARIANTS` / `ORIENTATIONS` are internal** to `panel-block-config.js` (nothing imported
  them). Full re-check on 2027-01-01: lint 0, strict complexity 0, 102/102 tests, axe 0 at
  1440/375/320 px, contrast ≥ 7.81:1 text / ≥ 5.42:1 lines, reflow, 200% text, text
  spacing, targets ≥ 77×31 px, focus 0 hidden, slowest interaction 16 ms, Lighthouse
  100/100/100/100 mobile and desktop (production-like relay, two runs).
- **Tabs: Title and Description under each Panel Item in the content tree** (user request,
  as for the accordion). The tab title is in the tab list and the Description in the
  panel, so no one element holds both; the editor files each field under its nearest
  `data-aue-resource`. In the editor only (`isEditor()`), the tab panel (the item) now
  also holds the Title instrumentation on a visually hidden, `aria-hidden` span
  (`editorTitleFrom`, global `.visually-hidden`). Canvas unchanged; published markup
  unchanged (no copy). Lighthouse 100 in 7 of 8 runs (one mobile 99, FCP +0.2 s, machine
  load; rerun 100).
- **Accordion divider after the description** (user request, Figma "List Item - Accordian"
  in `4453:80496`): the 1px `--color-border-strong` line moved from the summary to the
  whole item (`.panel-block-item`), so an open item reads title, description, line.
  Spacing from Figma: 12px title to line when closed and title to description
  (`--space-300`, the summary padding), 24px description to line (`--space-600`, body
  padding-end). An open item without a Description keeps 12px (empty body hidden).
  Checked: axe 0 at 1440/375/320 px on load and after opening, no sideways scroll, lint,
  102/102 tests, builds 209/209 and 86/86, Lighthouse 100/100/100/100 mobile and desktop
  (two runs).
- **Accordion description in the secondary grey** (user choice, Figma Content/Secondary
  `#525252`): `.panel-block-body` uses the global role `--color-text-section-supporting`
  (grey 700; grey 200 in dark sections), no block token. Contrast 7.81:1 light, 10.35:1
  dark; axe 0; Lighthouse 100 on all four, mobile and desktop. Tab descriptions unchanged.
  Not applied (kept from the design-system Accordion): the page's 40px item gap, 24px
  semibold title and 16px description.
- **Branch review: leftovers removed** (user request, panel-block code only, no visible
  change): the `accordian` → `accordion` fallback (`ALIASES`, its test and notes; a block
  saved with the development value needs Accordian picked again); the console warning for
  an item without a Title (published pages skip it silently; Title is required); the
  unused `span.panel-block-tab-label` in each tab (the button holds the text, new
  `titleText()`) and the `instrumented` parameter of `labelFrom()`; the unused
  `panel-block-editor-title` class; the `typeof HTMLElement` guard, the `?.` on
  `matches` and the unused `catch` binding. Checked: 16/16 panel-block and 101/101 unit
  tests, lint and strict complexity 0, builds 209/209 and 86/86, axe 0 at 1440/375/320
  px, editor mode (Untitled Panel Item, Title and Description under each item), Lighthouse
  100/100/100/100 mobile and desktop (two runs).
- **No item-level links** (user decision: the shared Anchor ID links to the block; verified
  that `anchor-*` on a Panel Block sets its id and the link scrolls it clear of the
  header, via `block-options.css`). Removed `showFromHash()`, the `hashchange` listener,
  `showItem()` (folded into `showSelected()`), the hash argument of `initialIndex()` and
  its test, the accordion items' ids and the block's own `scroll-margin` rules. Tab
  panels keep their Title-based ids for `aria-controls` / `aria-labelledby`. Note:
  Chromium still reveals a `hidden=until-found` panel on a link to its id (native
  fragment navigation fires `beforematch`, the same path as Find in page); kept, as
  turning it off would drop Find in page for hidden tabs. Checked: 15/15 panel-block and
  100/100 unit tests, lint and strict complexity 0, builds 209/209 and 86/86, axe 0 at
  1440/375/320 px, editor selection still shows the tab / opens the item, Lighthouse
  100/100/100/100 mobile and desktop (two runs).
- **Fix: an empty tab panel was an invisible Tab-key stop** (found by a stricter focus
  check: ring ≥ 2px, height > 0, not covered). A tab without a Description gave a
  zero-height panel with `tabindex=0` (WCAG 2.4.7 / 2.4.11 risk). `setPanelVisible()`
  now makes a shown panel focusable only when it has text (WAI-ARIA tabs guidance).
  Checked: 50 / 47 focus stops at 1440 / 375 / 320 px, all visible (one 0.4px sub-pixel
  edge at 320 px, ring drawn inside the tab), axe 0, 15/15 and 100/100 unit tests, lint
  0, Lighthouse 100/100/100/100 mobile and desktop (two runs; an earlier mobile 99 was
  the local live-reload script and warm-up, not the block).
- **Fix: accordion icons vanished in forced colours** (Windows high contrast; found by a
  new forced-colors check). The masked `::after` icon is drawn with `background-color`,
  which forced colours reset to the page colour, hiding the only visual open/closed state.
  `@media (forced-colors: active)` now sets it to the system colour `CanvasText` (kept in
  that mode; `currentcolor` with `forced-color-adjust: none` was tried and rejected: it
  resolves to the unforced near-black, invisible on the dark theme). Normal colours
  unchanged. Checked: icon black on white / white on black in both high-contrast themes,
  active tab line kept, axe 0 and all focus stops visible at 1440/768/375/320 px, lint
  0, 15/15 and 100/100 unit tests, Lighthouse 100/100/100/100 mobile and desktop (two runs).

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

## 2027-01-01: Proxy Section image overlay only with a Style colour (verified on branch `feature/section` from `tcs-eds` `e0b02c9`)

- The theme overlay tints a background image only with Style Grey or Dark
  (`resolveSectionConfig()` `image.overlay`, class `.has-background-overlay`). With Style
  Default the image shows as is; the Background Image description asks authors to check
  the text contrast.

## 2027-01-01: Proxy Section Style position and Default (verified on branch `feature/section` from `tcs-eds` `07f1f6f`)

- **Style** is the first TCS field, right after Section Name (Proxy Section and Columns
  Container), as in the requirements. The model check enforces the position.
- **Default (blank) applies no colour:** `legacyStyle()` removed, so values saved with the
  former Style Mode / Background Color no longer colour a section. The model check and
  unit tests confirm Default sets no class.

## 2026-12-31: Proxy Section Image Overlay and Focal Point removed (verified on branch `feature/section` from `tcs-eds` `a6238c9`)

- `backgroundOverlay` and `backgroundPosition` removed from the dialog, `section-config.js`
  (`BACKGROUND_POSITIONS`), `proxy-section.js`, the model check and `tcsExtensions`.
- Every background image keeps the theme overlay (always on) and is cropped around its
  centre. The `.no-background-overlay` class and `--section-background-position` are gone.
- Saved values stay in the content and are ignored, without warnings. Proxy Section uses
  8 dialog cells, Columns Container 14 (limit 17).

## 2026-12-31: Proxy Section Style field (verified on branch `feature/section` from `tcs-eds` `82bbda8`)

- **Style** (`sectionStyle`) replaces Style Mode, Background Color (Light) and Background
  Color (Dark): Default (blank, no class), Grey (`bg-grey theme-light light`), Dark
  (`bg-dark dark`). Colours, roles and band spacing come from the global `.light` /
  `.dark` / `.theme-light` rules; the `.bg-*` rules in `proxy-section.css` are gone.
- **Existing content:** `legacyStyle()` maps the saved Style Mode / Background Color
  (Dark Mode → Dark, Light grey → Grey, White / None → Default) until a Style is saved.
- **Not added (on request):** Navy (`bg-navy-color`) and Dark Green (`bg-dark-green`); no
  approved colour token exists. A saved unknown value falls back to Default with a warning.
- Columns Container is back within `xwalk/max-cells` (16 of 17); `npm run lint` passes.

## 2026-12-31: Proxy Section requirements, first part (verified on branch `feature/section` from `tcs-eds` `219eb7b`)

- **Width Type:** `contentWidth` renamed to `sectionWidth`, default Full Width (was Fixed
  Width). `resolveSectionConfig()` still reads `contentWidth` through the new
  `readValue()`, so existing sections render as before. Fixed Width behaviour unchanged.
- **Text width** (new, `textWidth`): With Right Space keeps default content in the left
  half of the row from 75rem (`proxy-section.css`); blocks keep their width.
- **Anchor name:** rule `^#?[a-z0-9][a-z0-9-]*# Changelog

Each entry: date, change, the repository revision the affected knowledge was verified against.

; `toAnchorId()` keeps a valid name as
  typed without its `#`. The property stays `id` (the id is in the initial HTML).
- **Image alt text:** label and description only; the property stays
  `backgroundImageDescription` (an `Alt` suffix would collapse into `backgroundImage`).
- **Not done (decision pending):** the single Style field (colours not defined), Fixed
  Width fix, renames of `name` / `id`. Columns Container now fails `xwalk/max-cells`
  (18 of 17) because it reuses every Proxy Section field; left as it is on request.
- First unit tests for `section-config.js`. `section-development.md`, `universal-editor.md`,
  `accessibility.md`, onboarding, catalog and function notes updated.

## 2027-01-01: History Timeline Milestone is a block item (working tree on `feature/5-blocks`, after `3088749`)

- `_history-timeline.json`: the Milestone definition (`history-timeline-item`) uses `core/franklin/components/block/v1/block/item`, as Adobe's container blocks (boilerplate `_cards.json`) do, so each Milestone renders as a row of the timeline. It was `core/franklin/components/block/v1/block`. Milestones saved before keep their stored resource type; add them again if one doesn't render as a card.
- `history-timeline-model.test.mjs` checks both resource types.

## 2026-12-31: No hard-coded values in the Video, History Timeline, Proxy Button and Proxy Text CSS (working tree on `feature/5-blocks`, after `f915954`)

- `styles/global.css` component tokens: `--history-timeline-card-1..8-width/height` (Tablet and up: Figma Article-1..8; Mobile: [extension]), `--history-timeline-closing-width` (Figma Continuation/width), `--history-timeline-closing-font-size` / `-line-height` (Figma Tokens/Font Size/22, Line Height/32), `--history-timeline-header-max-width` (375 / 768px, then `--layout-fixed-max-width`), `--video-max-width-square` / `-vertical` ([extension]).
- History Timeline: the block's own breakpoint overrides are gone (the tokens change per mode); the description uses the Body 3 tokens (line height 22.4px, was 22px). Video: the Pause / Play target uses `--space-1200`. Proxy Button: the underline offset comes from the global link style. Proxy Text: no `0ms` fallback on the word delay.
- Rendering checked at 375 / 800 / 1300px: unchanged apart from the description line height.

## 2026-12-31: Proxy Button shows its Text for external addresses (working tree on `feature/5-blocks`, after `50c5aee`)

- Text and Title are `linkLabel` / `linkTooltip`: AEM renders a link that is neither an AEM resource nor an `http(s)://`/`#` address (for example `www.google.com`) as plain text and drops the collapsed `linkText` / `linkTitle`, so the button showed the address. `linkText` / `linkTitle` rows and folded anchors are still read; the title `decorateButtons()` copies from the link text is ignored.
- `normalizeHref()` in `proxy-button-config.js` adds `https://` to bare web addresses; paths, anchors, schemes and file names are unchanged.

## 2026-12-31: Proxy Button matches the Proxy button sheet and is a standalone TCS block (working tree on `feature/5-blocks`, after `c87d656`)

- `proxy-button.model.json` no longer references `models/_button.json`: own definition and fields (`link`, `linkText`, `linkTitle` with the sheet's help texts). Manifest: Adobe Button moved to `replacedByBlocks` (`keptModels: ["button"]`, registered directly for existing default-content buttons); the approved-block exception (`definitionBlocks`) is removed from `model-validator.js`.
- Additional properties: the shared fields referenced one by one, with Motion Speed (`classes_motionSpeed`: Medium / `motion-fast` / `motion-slow`) and Animation Trigger (`classes_animationTrigger`: On Scroll / `motion-on-load`) after Animation type, shown when an animation is chosen. Only Proxy Button offers them.
- `setupBlockAnimation()` in `scripts/scripts.js` and `styles/block-options.css`: 0.3 s / 0.9 s durations and On Page Load; blocks without these classes are unchanged.

## 2026-12-31: Proxy Text is one item in Universal Editor (working tree on `feature/5-blocks`, after `da3da68`)

- `proxy-text.js` removes the on-page editing instrumentation (`data-aue-*`, `data-richtext-*`) from the rich-text cell, so the content tree shows Proxy Text without a "Text" item and a click selects the block; the text is edited in the properties panel.
- Removed the on-page colour palette (`proxy-text-editor.js`), which needs on-page editing. Selected words are coloured with colour links.

## 2026-12-31: Proxy Text colour palette on the page (working tree on `feature/5-blocks`, after `a32a4f6`)

- Removed the rich-text toolbar's Text Colour class picker (`advanced: ["classes"]`) from the `proxy-text` filter.
- Added `proxy-text-editor.js` (editor only): selecting words while editing shows a palette (Black, Grey 600, White, Grey 200, Remove colour; Alt+Shift+1-4 / Alt+Shift+0) that saves the colour as a colour link, which the published page turns into coloured words. Real links are protected.
- In the editor, colour links are coloured by their address in CSS; no class is added to the content.

## 2026-12-31: Proxy Text is a standalone TCS block (working tree on `feature/5-blocks`, after `c5a5a64`)

- `proxy-text.model.json` no longer references `models/_text.json`: it holds its own definition, model, fields and filter. The generated `component-*.json` files are unchanged. Proxy Button stays a proxy of Adobe's Button.
- New manifest section `replacedByBlocks` records Adobe Text (fingerprint, definition ids, replacing block, reason, `keptModels`); the `text` proxy entry is removed.
- `model-validator.js`: new `checkReplaced` (no Adobe reference, exactly the replacing block with its own model, valid schema, registration, generated files equal); `verify-baseline` and `compare` cover replaced components; governance accepts a replacing block for `ootbReplacements`.

## 2026-12-31: Proxy Text selected-text colour (working tree on `feature/5-blocks`)

- Added a Universal Editor rich-text class picker labelled Text Colour, limited to the four TCS colour classes. A selected text range is styled with the chosen class and the styling persists in published HTML.
- Kept the whole-block Text Colour field and legacy colour-link handling for existing authored content.

## 2026-12-31: Proxy Text colours (working tree on `feature/5-blocks`)

- Text Style (`textStyle`: Display 1-3, Body 1-3, Label 1) and Alignment (`textAlignment`: Left, Center, Right) as whole-block settings, as in the spreadsheet's toolbar list.

- Text Colour (`textColor`: Black, Grey 600, White, Grey 200) colours the whole block.
- Colour links: words linked to `#black`, `#grey-600`, `#white` or `#grey-200` become coloured spans on the page (links in the editor); published rich text keeps no colour styles.

## 2026-12-31: Proxy Text is a block (working tree on `feature/5-blocks`)

- Proxy Text inserts `core/franklin/components/block/v1/block` (block `proxy-text`, model `proxy-text`, filter `proxy-text`), approved in `definitionBlocks`; `model-validator.js` lets an approved block open a TCS-only model when Adobe ships none.
- Style tab aligned to the Proxy text sheet: Enable Text Animation and Maximum width (Full width or Right Space 30%).
- Rich-text toolbar in the `proxy-text` filter (`rte`): only formatting that reaches the page. Governance lists `proxy-text` as a container with no children.

## 2026-12-31: Proxy Button is a key-value block (working tree on `feature/5-blocks`, after `7c738f1`)

- Proxy Button inserts `core/franklin/components/block/v1/block` (block `proxy-button`, key-value), approved in `definitionBlocks` of `upstream-manifest.json`; `model-validator.js` checks the approval. With Adobe's button resource none of the TCS fields reached the page.
- Button Type is stored as `linkTarget` (`buttonType` failed `xwalk/no-orphan-collapsible-fields`); `linkType` and `buttonType` are read as aliases. Added the Style tab.

## 2026-12-31: Proxy Button replaced CTA Button (working tree on `feature/5-blocks`)

- Replaced `cta-button` with `proxy-button` in `blocks/tcs-proxy/`.
- Added Proxy Button views, styles, icons, alignment, modal/new-window behavior and additional properties.
- Added the shared Additional Properties tab to Proxy Button.

## 2026-12-31: History Timeline integration (working tree on `feature/5-blocks`, `02d484b`)

- Registered History Timeline and its milestones in TCS Content, the section and columns filters, and component governance. Shared Additional properties remain unchanged.
- The model uses `titleType` and `closingMessage` for EDS compatibility. Universal Editor markup and editing still need verification.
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
