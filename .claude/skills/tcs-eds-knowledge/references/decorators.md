# Decorator development (page, section, block)

How decoration works in `sradha-tcs/tcs-eds` and how to add or extend a decorator safely.

- **Rules:** coding standards `ARCH-01` (content first), `ARCH-02`, `ARCH-04` (don't
  fork more Adobe code), `ARCH-05` (global versus block code), `JS-01`, `JS-03` to
  `JS-10`, `UE-06`, `UE-07`, `A11Y-*`, `PERF-*`.
- **Inventory:** `function-catalog.md` (generated) lists every function, with its 20
  facts. This page explains how the functions fit together.
- **Verified:** 2026-12-27 at `tcs-eds` `b1e9c29`, by reading the code, diffing it with the
  Adobe baseline (`941e2bc`) and tracing a page load in the local preview (round 3 in
  `../VALIDATION-REPORT.md`).

A **decorator** is a function that takes server-rendered HTML and enhances it in place:
classes, wrappers, attributes, behaviour. It doesn't create the content. This project has
three levels:

| Level | Decorators | Runs on |
|---|---|---|
| Page | `decorateMain()` and the functions it calls; `loadEager()` page setup | `main` of the page, of every fragment, of an editor update |
| Section | Adobe `decorateSections()`, then TCS `decorateProxySections()` and `buildColumnsSections()` (Columns Container sections) | `main > div` |
| Block | `decorate(block)`, the default export of `blocks/<group>/<name>/<name>.js`, called by `loadBlock()` | one `div.<name>` block |

## 1. Lifecycle (verified)

### 1.1 Sequence

```
head.html
 ├─ <script type=module src=/scripts/aem.js>       import → init(): setup() (window.hlx, codeBasePath), sampleRUM()
 ├─ <script type=module src=/scripts/scripts.js>   import → static imports: proxy-section.js → section-config.js
 │                                                  → loadPage()
 └─ <link /styles/styles.css>                       @import default.css, global.css, block-options.css, proxy-section.css
                                                    (render-blocking)
loadPage()
 ├─ EAGER  loadEager(document)                                         synchronous until the first await
 │   ├─ document.documentElement.lang = 'en'                           (JS only: G-11)
 │   ├─ decorateTemplateAndTheme()                                     body classes from template/theme metadata
 │   ├─ decorateMain(main)  ── page decorator, synchronous ──────────────────────────────┐
 │   │    1 decorateIcons(main)          span.icon → <img>                               │
 │   │    2 buildAutoBlocks(main)        empty today                                     │
 │   │    3 decorateSections(main)       Adobe: wrappers, .section, data-*, hidden       │ SECTION
 │   │    4 decorateProxySections(main)  TCS: width, theme, bg, rounded, image, anchor   │ SECTION
 │   │    4b buildColumnsSections(main)  TCS: Columns Container → synthetic block        │ SECTION
 │   │    5 decorateBlocks(main)         Adobe: .block, data-block-name/status           │ BLOCK (marking only)
 │   │    6 decorateButtons(main)        Adobe boilerplate: p.button-wrapper > a.button  │
 │   │                                                                                    ┘
 │   ├─ body.classList.add('appear')                                    page becomes visible
 │   ├─ await loadSection(first section, waitForFirstImage)             blocks of section 1 → LCP image
 │   └─ loadFonts() if innerWidth >= 900 or fonts loaded this session
 ├─ LAZY   loadLazy(document)
 │   ├─ loadHeader(header)        NOT awaited: buildBlock + decorateBlock + loadBlock (fetches the nav fragment)
 │   ├─ await loadSections(main)  section by section, block by block, in document order
 │   │      loadSection(section): status loading → for each div.block: await loadBlock(block) → loaded, display reset
 │   │      loadBlock(block):     status loading → decorateBlockAnchor → [block CSS ‖ import JS → await decorate(block)]
 │   │                            → setupBlockAnimation → scrollToBlockAnchor → status loaded
 │   ├─ scroll to #hash
 │   ├─ loadFooter(footer)        NOT awaited (after all sections)
 │   ├─ loadCSS(lazy-styles.css)
 │   └─ loadFonts()
 └─ DELAYED loadDelayed(): setTimeout(import('./delayed.js'), 3000)    empty today
```

Fragment block, header and footer call `loadFragment(path)`, which runs the same
`decorateMain()` and `loadSections()` on a detached `<main>` and then moves the decorated
sections into the block. Universal Editor updates run selected decorators again on a
**new copy** of the changed element (section 1.4).

### 1.2 What the trace showed

Local preview, test page with three sections (default content; dark Full Width section with
a fragment and a block; a section with invalid values and a background image), 1280 px
wide. Times are from navigation start.

| ms | Event |
|---|---|
| 72-73 | `aem.js`, `scripts.js`, `styles.css` requested |
| 90-91 | `default.css`, `global.css`, `block-options.css`, `proxy-section.css` (via `@import`) |
| 94-134 | `proxy-section.js`, `section-config.js` (static imports of `scripts.js`) |
| 166 | in one task: `lang=en`; all sections get `.section` + TCS classes; all blocks `data-block-status=initialized`; `body.appear`; section 1 (no blocks) `loaded` |
| 167 | `fonts.css` (wide screen) |
| 168 | header block created; `header.css` + `header.js`; section 2 `loading`; `fragment.css` + `fragment.js` |
| 182 | fetch of the fragment and of `nav.plain.html`, in parallel |
| 189-193 | fragment `loaded`, then the block after it (`loading` → `loaded`), section 2 `loaded`; section 3 and its blocks |
| 194 | footer block created; `footer.css`, `footer.js`, `lazy-styles.css`; footer fragment fetch |
| 408 / 426 | footer `loaded`, header `loaded` (the header finished last: its fetch ran in parallel) |
| 3195 | `delayed.js` |

Each block's CSS was requested just before its JS (in parallel); no stylesheet was
requested twice.

### 1.3 Answers

| Question | Answer |
|---|---|
| What runs first? | `aem.js` `init()` (on import), then `scripts.js` `loadPage()` → `loadEager()` |
| Who calls whom? | `loadPage` → `loadEager` → `decorateMain` → the seven decorators; `loadEager`/`loadLazy` → `loadSection(s)` → `loadBlock` → block `decorate`. Full call graph: `function-catalog.md` rows 10 and 11. |
| Global (page) decorators | `decorateTemplateAndTheme`, `decorateMain` and its seven calls, `decorateButtons`, `decorateIcons` |
| Section decorators | `decorateSections` (Adobe), `decorateProxySections`, `buildColumnsSections` (TCS) |
| Block decorators | `decorateBlock` (Adobe, marks the block), `loadBlock` (TCS fork: loads and calls `decorate`), each block's `decorate(block)`; block options (`decorateBlockAnchor`, `setupBlockAnimation`) |
| When is CSS loaded? | Global CSS from `head.html` (render-blocking, includes `proxy-section.css`); block CSS in `loadBlock`, in parallel with its JS, before the block is shown; `fonts.css` eager on wide screens else lazy; `lazy-styles.css` after all sections |
| When does the DOM change? | Synchronously in `decorateMain` (eager, before the first paint of `main`); then per block inside `loadBlock` while its section is still hidden; header and footer after their fragment fetch |
| What can run more than once? | `decorateMain`, `decorateSections`, `decorateProxySections`, `buildColumnsSections`, `decorateBlocks`, `decorateButtons`, `decorateIcons`, `decorateRichtext` (fragments and editor updates), `loadBlock`/`loadSection(s)` (status guards), `loadFragment` (once per fragment). Block `decorate` runs once per element, and again only on a new element (editor). |
| What is asynchronous? | `loadPage`, `loadEager`, `loadLazy`, `loadSection(s)`, `loadBlock`, `loadHeader`, `loadFooter`, `loadFonts`, `loadCSS`, `loadScript`, `loadFragment`, `waitForFirstImage`, the fragment/header/footer `decorate`, `applyChanges`. All `decorate*` page and section functions are synchronous. |
| Where are blocks discovered? | `decorateBlocks(main)`: every `div.section > div > div`. The first class is the block name. |
| Where are events registered? | Only in block `decorate` (header) and in block options (`setupBlockAnimation`: one `IntersectionObserver`); `proxy-section.js` adds one `IntersectionObserver` per decorative background image. No page-level listeners on published pages. |
| Responsive initialisation | CSS media queries; in JS only the header (`matchMedia('(min-width: 56.25rem)')` + `change` listener) and `loadEager` (`innerWidth >= 900` for fonts) |
| Lazy loading | Images: `loading=lazy` except the first section's image (`waitForFirstImage`); background images by `IntersectionObserver`; block code per block on demand; `delayed.js` after 3 s |

### 1.4 Universal Editor

`scripts/editor-support.js` is loaded only in the editor. On each `aue:content-*` event it
sanitises the returned HTML (DOMPurify), inserts the **new** element next to the old one,
decorates the new one and removes the old one:

| Changed | Decorators run on the new element |
|---|---|
| `main` | `decorateMain`, `decorateRichtext`, `loadSections` |
| Block | `decorateButtons`, `decorateIcons`, `decorateBlock`, `decorateRichtext`, `loadBlock` |
| Section | `decorateButtons`, `decorateIcons`, `decorateRichtext`, then on the parent: `decorateSections`, `decorateProxySections`, `buildColumnsSections`, `decorateBlocks`, `loadSections` |
| Default content | `decorateButtons`, `decorateIcons`, `decorateRichtext` on the parent |

Consequence: a page-level decorator added to `decorateMain` must be added to the matching
rows here too (`UE-07`). A block decorator must work on a fresh copy of the block, because
the editor never re-decorates the same element (`JS-09`).

## 2. Page decorator development

Page-level code is in `scripts/scripts.js` (`ARCH-05`). There is no other page decorator
today, and `scripts/delayed.js` is empty.

| Topic | How, in this repo |
|---|---|
| Initialisation | `loadPage()` runs once per document (module evaluation). Add eager work to `loadEager` only if LCP needs it; everything else goes to `loadLazy`, non-essential and consent-bound code to `delayed.js` (`PERF-08`). |
| Global DOM enhancement | Add a step to `decorateMain(main)` only if every page, fragment and editor update needs it. It runs synchronously before the first paint: no layout reads, no fetch. Mirror it in `editor-support.js` (`UE-07`). |
| Metadata | `getMetadata(name)` (`aem.js`). Body classes come from `template` / `theme` (`decorateTemplateAndTheme`). Page model fields: `proxy-page.model.json` (`proxy-overlays.md`). |
| Shared accessibility | `lang` is set in `loadEager` (hard-coded `en`, G-11). There is no skip link (`accessibility.md` section 2). Focus styles are global CSS (`styles/global.css` section 5), not JS. |
| Global events | None on published pages. If one is needed, add it once (module-level guard or `{ once: true }`), use `{ passive: true }` for scroll/touch, and clean up with an `AbortController` (`JS-05`). |
| Configuration | `BLOCK_PATHS`, the block option constants (`ANCHOR_CLASS`, `ANIMATION_*`) at the top of `scripts.js`. No environment URLs in code: use `window.hlx.codeBasePath` and relative paths (`REPO-*`). |
| Error handling | Page decorators have no `try/catch` today (except `buildAutoBlocks`), so an exception in `decorateMain` stops the page. Wrap new optional steps in `try/catch` with a `console.warn` (`JS-12`); never let an optional feature break LCP. |
| Performance | Keep eager work proportional to the first section. `decorateMain` already walks `main` six times (plus `buildColumnsSections`, which only scans `main > .section`). Don't add another full-page `querySelectorAll` when the work belongs to one block. |

Rules:
- Don't add page-wide DOM changes for one block's needs: put them in the block.
- Don't remove or rebuild authored HTML (`ARCH-01`). Add classes and wrappers.
- Don't copy more `aem.js` functions into `scripts.js` (`ARCH-04`): wrap them, as
  `decorateMain` does with `decorateProxySections` after `decorateSections`.
- No API calls, no business logic (`repository-boundaries.md`).

Verified example: the Proxy Section hook. One import and one line in `decorateMain`, the
same line in `editor-support.js`, and an idempotent function (`WeakSet`).

## 3. Section decorator development

The section decorator is `decorateProxySections(main)` in
`blocks/tcs-proxy/proxy-section/proxy-section.js`. Its values come from
`section-config.js`. Feature detail: `section-development.md`.

| # | Question | Answer, in this repo |
|---|---|---|
| 1 | How are author properties retrieved? | As `data-*` attributes on the section: rendered by the delivery pipeline on published pages, created from `section-metadata` rows by Adobe's `decorateSections()` in the editor and in local drafts. `resolveSectionConfig(section.dataset)` reads them (lower-case keys: `data-contentwidth` → `dataset.contentwidth`). |
| 2 | How do they map to classes? | Through the tables in `section-config.js`: `CONTENT_WIDTHS` (values are the classes), `SECTION_STYLES` (`bg-grey` → `bg-grey theme-light light`, `bg-dark` → `bg-dark dark`), `roundedEdge` → `rounded-edge`, image → `has-background-image` / `no-background-overlay`. Invalid values fall back to the default and log a `[tcs proxy section]` warning (verified: `huge` → `fixed-width`; `bg-navy-color` → Default, 2026-12-31). |
| 3 | How are styles applied? | Classes only. `proxy-section.css` (render-blocking, unlayered) and the theme tokens in `styles/global.css` do the styling; the JS sets no colours. The background image is always centred; the theme overlay applies only with Style Grey or Dark (`has-background-overlay`). |
| 4 | How do nested blocks inherit themes? | CSS cascade: `.theme-dark` / `main .section.dark` redeclare the colour role tokens, and every block uses role tokens. A section with Style Default gets **no** theme class, so it inherits its parent's theme (a fragment section inside a dark section stays dark). |
| 5 | How is responsive behaviour preserved? | The decorator adds no inline sizes; widths and gutters are CSS tokens per breakpoint (`--layout-gutter`, `--layout-fixed-max-width`). The background image uses 750 / 2000 px renditions with a `(min-width: 600px)` source. |
| 6 | How are anchor IDs generated? | `decorateAnchor`: takes `section.id` (published) or `data-id` (editor), normalises it with `toAnchorId()` (`Our Services!` → `our-services`), gives it to the first section only (later ones log a warning), removes a heading `id` that equals it, and never takes an `id` another element owns. Gap: a fragment is decorated before it is in the page, so its anchors are only checked inside the fragment (G-22). |
| 7 | How are background images handled? | `decorateBackgroundImage`: no alt text → decorative CSS background on an `aria-hidden` layer, set when the section is within 200 px of the viewport; alt text → `<picture>` with that alt. The first section of the page loads eagerly (possible LCP). The section background colour stays underneath. |
| 8 | How is repeated decoration prevented? | A module-level `WeakSet` of enhanced section elements, plus "already has a `.section-background`" in `decorateBackgroundImage`. The editor replaces sections with new elements, which are enhanced again. Calling `decorateProxySections(main)` again changes nothing (verified). |

Rules:
- Section code sets section classes, the background layer and the anchor. Anything a block
  needs (spacing inside a block, block colours) belongs to the block.
- Keep the DOM Adobe creates: `.section > .default-content-wrapper | .<block>-wrapper`.
  The only TCS addition is the first-child `.section-background` layer.
- Both section models must keep working: Adobe `section` (Style, `.highlight`) and
  `proxy-section` (`section-development.md` section 4).
- A new property: model field, `section-config.js`, `resolveSectionConfig`, `enhanceSection`,
  CSS, and `npm run build:json` (`section-development.md` section 5).

## 4. Block decorator development

### 4.1 Shape and lifecycle assumptions

```js
/**
 * <Name>: <purpose>.
 * Content contract: row 1 …, row 2 …  (what authors provide, which rows are optional)
 * Options: classes `<variation>` …
 * @param {Element} block The block element
 */
export default async function decorate(block) { … }
```

What `loadBlock()` guarantees before it calls `decorate(block)`:
- `block` has `.block`, `data-block-name` and `data-block-status="loading"`, and bare text in
  its cells is wrapped in `<p>` (`wrapTextNodes`);
- page decorators have already run on its content: icons, and **buttons**
  (`p.button-wrapper > a.button`; the header removes them where it doesn't want them);
- its section is still hidden (`display:none`) until all its blocks are decorated;
- its CSS loads in parallel; the block is shown only after both are done;
- `decorate` runs **once per element**. The status guard is the only guard: never call a
  block's `decorate` yourself; call `loadBlock(block)`.

After `decorate` returns, `loadBlock` applies the block options (animation, anchor scroll).

### 4.2 The ten steps

| # | Step | How |
|---|---|---|
| 1 | Initialise | Read the rows once: `const [mediaRow, textRow] = block.children;`. Await only what the block itself needs. |
| 2 | Inspect the DOM | Inspect the real markup first (`curl <page>.plain.html`, or the local draft). Universal Editor and published pages give the same rows and cells; authors may leave any optional row empty or missing. |
| 3 | Extract content | Query inside `block` only (`block.querySelector`, `:scope >`). Use `readBlockConfig(block)` for key/value blocks. Use the `?.` guard on every optional row (`JS-07`). |
| 4 | Apply classes | `classList.add('<name>-media')`: names prefixed with the block name, scoped CSS (`CSS-*`). Never `<name>-wrapper` / `<name>-container` (sections use them). |
| 5 | Variations | Branch on `block.classList.contains('<variation>')` in the same `decorate` (`block-variations.md`). Never copy the block. |
| 6 | Events | Delegate to the block (`block.addEventListener('click', …)`). Listeners on `window`/`document`/`matchMedia` need a reason and an `AbortController` (`JS-05`). |
| 7 | Responsive | CSS first. JS breakpoints only with `matchMedia` in rem, matching the CSS (`37.5rem`, `75rem`; header `56.25rem`). |
| 8 | Accessibility | Keep the authored heading levels and alt text; add ARIA only for behaviour (`aria-expanded`, `aria-controls`); keyboard support for every interaction; respect reduced motion (`accessibility.md`). |
| 9 | Errors | Missing content: leave the authored content as it is and return. `loadBlock` logs a thrown error and shows the block as it is, so never leave half-built DOM behind before a throw: build new elements detached, then swap them in. |
| 10 | Cleanup | Disconnect observers after use (as `setupBlockAnimation` does); with an `AbortController` the listeners go when the block is removed. Editor updates remove the old element, so element-scoped listeners need no cleanup. |

### 4.3 Mandatory rules

1. Decorate only `block` and its descendants. No `document.querySelector` for content
   (exceptions: `isEditor`-style checks, `getMetadata`).
2. No global selectors in CSS or JS.
3. Keep semantic HTML: headings, lists, links, `<picture>` stay what they are.
4. No duplicate wrappers: check before you wrap (`if (!row.querySelector(':scope > .x'))`)
   or move the authored nodes into one new wrapper.
5. No duplicate listeners: add them in `decorate` only (it runs once per element), or use a
   named function, `{ once: true }` or a guard.
6. No `innerHTML` with authored, URL or API values (`SEC-01`). Static markup strings with
   no data are allowed (`JS-04`).
7. Keep authored content: move nodes, don't recreate them. When you replace an authored
   element, call `moveInstrumentation(from, to)` (`UE-06`), or the editor loses it.
8. No new dependencies (`ARCH-13`).
9. Keep it small: block code is loaded per block, so heavy optional code goes behind
   `import()` on interaction or visibility (`JS-10`).
10. Reuse the helpers in `utilities.md` section 2 before writing one.

## 5. Idempotency

| Risk | Where it is handled today | Rule for new code |
|---|---|---|
| Duplicate initialisation | `data-block-status` / `data-section-status` in `loadBlock` / `loadSection`; `data-section-status` filter in `decorateSections`; `WeakSet` in `decorateProxySections` | A page or section decorator must be safe to run twice on the same element. A block `decorate` runs once per element, and must work on a fresh copy. |
| Duplicate wrappers | `decorateSections` skips decorated sections; `decorateBackgroundImage` checks for `.section-background` | Check before you wrap, or build from the authored nodes once. |
| Duplicate listeners | `focusNavSection` reuses one named function (the browser keeps one) | Named functions or `AbortController`; never an anonymous listener in code that can run twice. |
| Duplicate IDs | `decorateBlockAnchor` and `decorateAnchor` check existing ids (first wins, warning) | Never set an id without checking `document.getElementById`; fragments are checked late (G-22). |
| Duplicate classes | `classList.add` is a no-op for existing classes | Use `classList`, never string concatenation of `className`. |
| Duplicate requests | `loadCSS` / `loadScript` skip an existing `href` / `src`; `loadBlock` status guard | Don't fetch in `decorateMain`; `loadFragment` doesn't cache, so don't call it twice for one block. |
| Duplicate observers | `setupBlockAnimation` (`animate-ready` guard, disconnects); background image observer disconnects after use | One observer per element, disconnected when done (`JS-08`). |

Verified on 2026-12-27 by running each decorator a second time on a decorated page
(validation R3-4):

| Called again | Result |
|---|---|
| `decorateIcons`, `decorateSections`, `decorateProxySections`, `decorateBlocks`, `decorateButtons`, `decorateMain` | DOM unchanged, no request |
| `loadBlock` (every block), `loadSections` | DOM unchanged, no request |
| Teaser template `decorate` (`block-development.md`) | DOM unchanged (one `<picture>`, no duplicate class) |
| Fragment `decorate` | **Not idempotent:** loads the first link *inside* the loaded fragment (2 fetches, the page loaded into itself) |
| Header `decorate` | One `nav#nav` (rebuilt), but **one more `matchMedia` listener** bound to the removed nav |

The two block results don't happen in normal use, because `loadBlock` calls `decorate` once
per element. They show why the status guard must not be bypassed, and that a guard inside a
block is needed only if the block can be decorated outside `loadBlock`. Don't add a guard
that blocks legitimate re-decoration: the editor decorates **new** elements, so a guard
keyed on the element (`WeakSet`, a class on the block) is right, and a module-level
"already ran" flag is wrong.

## 6. Static HTML and decorators

The server-rendered HTML is the content; the decorator is the enhancement (`ARCH-01`,
`static-eds-native-html.md`).

| Content | In the initial HTML | The decorator adds |
|---|---|---|
| Cards (hypothetical) | each card's picture, heading, text and link as rows | grid classes, `<ul>`/`<li>` built from the authored rows (`JS-04` example), `moveInstrumentation` |
| Accordion (hypothetical) | each heading and its panel content | buttons with `aria-expanded` / `aria-controls`, the toggle behaviour; panels collapsed by JS only, so without JS all content shows |
| Section (verified) | the sections with their `data-*` properties | classes, background layer, anchor |
| Fragment, header, footer (verified) | **only the link** to the fragment | the fragment content, fetched in the browser: not in the initial HTML (G-12) |

The decorator must never be the only source of public content. Fetching HTML in the
browser (as fragments do) doesn't put it in the initial HTML for crawlers
(`ai-crawlability.md`).

## 7. Dynamic data

When a decorator needs data that isn't authored:

1. Classify it (`templates/static-dynamic-decision.md`).
2. Check `tcs-edge-function` for a function to reuse. Today there is none; the
   validated pattern is `examples/edge-composition-prototype.md`.
3. Keep the upstream API call, secrets and HTML rendering in `tcs-edge-function`
   (`repository-boundaries.md`).
4. Public and crawlable: the Edge Function composes escaped semantic HTML into the page
   (`html-stitching.md`). The block decorates that markup like authored content.
5. The supported composition point is the production domain behind the Adobe Managed CDN.
   It isn't configured yet (G-13), so `*.aem.page` / `*.aem.live` show the authored fallback.
6. Browser JavaScript is only progressive enhancement (filters, "show more"), never the
   source of public content, and never calls the upstream API (`ARCH-10`, `SEC-*`).

## 8. Checklist

`templates/decorator-checklist.md`.
