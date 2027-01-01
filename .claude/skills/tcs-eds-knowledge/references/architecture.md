# Architecture (verified)

Verified on 2026-12-27 against `main` at `635bf3c`. Rules: `aem-eds-coding-standards`
(`references/architecture.md`, `references/project-baseline.md`).

## 1. System context

```
AEM as a Cloud Service author (/content/tcs-eds)        GitHub sradha-tcs/tcs-eds (this repo)
  Universal Editor edits pages                              code: blocks/, scripts/, styles/, models/
  └─ /bin/franklin.delivery (markup content source)         └─ AEM Code Sync
            │                                                         │
            ▼                                                         ▼
     Edge Delivery Services  main--tcs-eds--sradha-tcs.aem.page (preview) / .aem.live (live)
```

| Item | Value | Source |
|---|---|---|
| Content source | AEM author, `markup` type: `https://author-p220207-e2271469.adobeaemcloud.com/bin/franklin.delivery/sradha-tcs/tcs-eds/main` | site configuration (coding-standards baseline). `fstab.yaml` is not the source of truth. |
| Starter | `adobe-rnd/aem-boilerplate-xwalk` | `AGENTS.md`, `models/`, `scripts/editor-support*.js` |
| Code repo / branch | `sradha-tcs/tcs-eds`, default `main` | `git remote -v` |
| Multi-field | enabled | `xwalk.json` |
| Indexing | `query-index.json` from all pages (`title`, `lastModified`, `robots`); `sitemap.xml` from it | `helix-query.yaml`, `helix-sitemap.yaml` |

### 1.1 Two repositories and the delivery flow

Added 2026-12-27, at `tcs-eds` `1b4a531` and `tcs-edge-function` `a84074d`. Details:
`repository-boundaries.md`, `html-stitching.md`.

| Repository | Role | Today |
|---|---|---|
| `sradha-tcs/tcs-eds` | static presentation: blocks, models, CSS, semantic HTML decoration | in production use on `*.aem.page` / `*.aem.live` |
| `sradha-tcs/tcs-edge-function` | dynamic: APIs, secrets, server-side HTML, composition at the CDN | unmodified Adobe boilerplate; not deployed (NOT VERIFIED) |

**Delivery today** (verified): there's no production domain and no Adobe Managed CDN
configuration for this site.

```
Author (Universal Editor) ─► AEM author ─► EDS  main--tcs-eds--sradha-tcs.aem.page / .aem.live
                                                  │  HTML with all authored main content
                                                  ▼  (noindex on these hosts)
                                             Browser: scripts.js decorates; header, footer, fragments fetched client-side
```

**Target** (decision AD-01; the mechanism is verified in Adobe's example and locally, not
deployed):

```
Browser / crawler ─► Adobe Managed CDN (production domain, cache)
                        │ HTML paths, cache miss: originSelectors → edgefunction-<name>
                        ▼
                     Edge Function (tcs-edge-function) ──► external APIs (secrets, timeouts)
                        │ fetches the page from main--tcs-eds--sradha-tcs.aem.live
                        │ renders escaped semantic HTML, fills <div class="dynamic-listing source-…">
                        ▼
                     composed page (merged Surrogate-Key, short TTL) ─► CDN cache ─► browser / crawler
                                                                            │
                                                           scripts.js decorates; no API calls
```

How Universal Editor gets its configuration (seen in the HTML the author renders for a
page): `<script type="application/vnd.adobe.aue.component+json" src="/content/tcs-eds.resource/component-definition.json">`,
the same for `component-models.json` and `component-filters.json`, plus `scripts/aem.js`,
`scripts/scripts.js` and `scripts/editor-support.js`. So the editor reads the
**generated** files from the code branch. `editor-support.js` is loaded only in the editor,
never on published pages.

## 2. Page rendering lifecycle

Full lifecycle diagram, the traced timings and the decorator rules: `decorators.md`
(round 3, verified at `b1e9c29`). Every function with its stage and callers:
`function-catalog.md`. Summary:

`head.html` loads `scripts/aem.js`, `scripts/scripts.js` (modules, CSP nonce) and
`styles/styles.css`. `scripts/scripts.js` `loadPage()` then runs three phases:

| Phase | Function | What happens |
|---|---|---|
| Eager | `loadEager` | Sets `lang="en"` (risk R-06), runs `decorateTemplateAndTheme()`, then `decorateMain(main)`. Adds `body.appear` and loads the first section (`waitForFirstImage`). Fonts load now on wide screens (`innerWidth >= 900`) or if already loaded this session. |
| Lazy | `loadLazy` | `loadHeader`, `loadSections(main)`, scroll to `#hash`, `loadFooter`, `styles/lazy-styles.css`, `loadFonts()` |
| Delayed | `loadDelayed` | `import('./delayed.js')` after 3 s (the file is empty) |

`decorateMain(main)` runs, in order: `decorateIcons`, `buildAutoBlocks` (empty),
`decorateSections` (Adobe), `decorateProxySections` (TCS,
`blocks/tcs-proxy/proxy-section/proxy-section.js`), `buildColumnsSections` (TCS,
`blocks/tcs-containers/columns-container/columns-sections.js`), `decorateBlocks` (Adobe),
`decorateButtons` (Adobe boilerplate, unchanged; verified against the baseline in round 3).

### Block loading (forked from aem.js)

`scripts/scripts.js` exports its own `loadBlock`, `loadSection` and `loadSections` (risk
R-05). The block's code path is
`${codeBasePath}/blocks/${BLOCK_PATHS[name] || name}/${name}.{js,css}`.

`loadBlock` also does the following:
- runs `decorateBlockAnchor` before decoration;
- runs `setupBlockAnimation` and `scrollToBlockAnchor` after it;
- catches module errors, so a broken block logs `failed to load module for <name>` and
  the page continues;
- sets `data-block-status` to `loading`, then `loaded`. That status is the only guard
  against decorating a block twice (`decorators.md` section 5).

`BLOCK_PATHS` today:

```js
header: 'tcs-structure/header', footer: 'tcs-structure/footer', fragment: 'tcs-containers/fragment'
```

`scripts/aem.js` also exports a `loadBlock`, but that one only knows `/blocks/<name>/`.
Code in this repo must import the loaders from `scripts/scripts.js`, as
`blocks/tcs-containers/fragment/fragment.js` does.

### Section decoration

Adobe's `decorateSections` (`scripts/aem.js`) works like this:
- it wraps the content in `.default-content-wrapper` and `.<block>-wrapper` divs;
- it reads `div.section-metadata`: `style` becomes classes, and every other key becomes a
  `data-*` attribute (camel-cased, so `contentWidth` becomes `data-contentwidth`);
- it marks the section `data-section-status="initialized"` and hides it until it loads.

Then `decorateProxySections` maps the TCS data attributes to classes (`fixed-width`,
`bg-grey theme-light light`, `bg-dark dark`, `rounded-edge`, `has-background-image`) and sets up the background
image layer and the anchor id. Details: `section-development.md`.

### Universal Editor live updates

`scripts/editor-support.js` listens for `aue:content-patch`, `-update`, `-add`, `-move`,
`-remove` and `-copy`. It sanitises the returned HTML with `scripts/dompurify.min.js`, then
re-decorates only the changed part:

| Changed part | Functions re-run |
|---|---|
| Block | `decorateButtons`, `decorateIcons`, `decorateBlock`, `decorateRichtext`, `loadBlock` |
| Section | `decorateButtons`, `decorateIcons`, `decorateRichtext`, `decorateSections`, `decorateProxySections`, `buildColumnsSections`, `decorateBlocks`, `loadSections` |
| Anything it can't patch | Full page reload |

Any new page-level decoration added to `decorateMain` must also be added here (`UE-07`).

## 3. Authoring pipeline (build time)

```
models/_component-models.json     ─┐  references ("..."), composed by merge-json-cli 1.0.4
models/_component-definition.json  ├─ npm run build:json ─► component-models.json
models/_component-filters.json    ─┘                        component-definition.json
                                                             component-filters.json   (generated, committed)
   ├─ blocks/tcs-proxy/proxy-*/proxy-*.model.json   TCS proxies of Adobe's models/_*.json (by reference)
   ├─ blocks/tcs-{containers,content,structure}/**/_*.json   block definitions, models, filters
   └─ models/_additional-properties.json            shared "Additional properties" tab (block options)
postbuild:json ─► model-validator.js validate (proxies + governance)
               └► section-model-check.mjs validate (Proxy Section)
```

Details: `universal-editor.md`, `proxy-overlays.md`, `component-governance.md`.

## 4. CSS architecture

`styles/styles.css` declares `@layer default, global;` and imports:
- `default.css` (reset, in layer `default`);
- `global.css` (TCS design system, in layer `global`);
- `block-options.css` and `blocks/tcs-proxy/proxy-section/proxy-section.css`
  (unlayered).

Block CSS is unlayered and loads per block, so it always beats the layers.
`lazy-styles.css` (empty) loads after LCP. `fonts.css` loads as described in section 2.
Details: `css-design-system.md`.

## 5. Responsibilities (verified)

| Layer | In this repo | Not in this repo |
|---|---|---|
| Frontend (this repo) | Decoration, styling, authoring models, governance, editor live updates, fragment loading | |
| Content (AEM author) | Pages, nav/footer pages, assets, page properties | |
| Edge (EDS) | Rendering, query index (`helix-query.yaml`), sitemap, CSP header from `head.html` meta (`move-to-http-header`) | No edge workers or custom Edge Functions found |
| Applications / backend | | No App Builder actions, APIs or backend code found. Backend repositories are out of scope. |

## 6. Open risks to know before changing code

These come from the coding-standards baseline (risks R-01 to R-14). The most relevant:
- **R-01, R-02:** header and footer crash when the nav or footer fragment is missing.
- **R-05:** loaders are forked from `aem.js`.
- **R-07:** the pre-commit hook skips `*.model.json` changes.
- **R-11 (resolved, migration round):** new blocks can be added to the section filter;
  `check:section-model` 7b checks them.
- **R-13:** anchor offset is smaller than the fixed header.
