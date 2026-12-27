# Shared utilities development

How to find, reuse and, only when needed, create a utility function in either repository.

- **Rules:** coding standards `JS-03` (use the shared helpers), `JS-08`, `JS-11`, `JS-13`
  (testable structure), `TEST-05` (unit tests), `ARCH-02`, `ARCH-05`, `ARCH-13`, `SEC-01`,
  `SEC-04`, `REPO-01`.
- **Inventory:** `function-catalog.md` (generated; every `tcs-eds` function with its
  consumers). `tcs-edge-function` functions are in section 6 of this page.
- **Verified:** 2026-12-27 at `tcs-eds` `b1e9c29` and `tcs-edge-function` `a84074d`.

**Reuse before creating.** A new helper needs a documented reason why no existing one
works.

## 1. Decide: reuse, extend or create

```
Need a helper?
 ├─ 1. Search: function-catalog.md (rows 4, 11), section 2 below, grep -rn "<verb>" scripts blocks
 │      └─ found and fits → import it. Done.
 ├─ 2. Found, but almost fits?
 │      ├─ Adobe (aem.js) → don't change it (CORE-01). Wrap it in your code.
 │      └─ TCS → extend it compatibly: new optional parameter at the end, same default behaviour,
 │               all consumers (row 11) still pass. Otherwise create a new one.
 ├─ 3. Only one block needs it → a module-private function in that block's file (ARCH-02).
 ├─ 4. Two or more blocks need it, or it's page-level → a shared module (section 4).
 └─ 5. It needs secrets, an upstream API or server-side HTML → tcs-edge-function (section 6).
```

How to spot duplicate logic before you write it:
- search for the **operation**, not your function name: `closest(`, `createElement('picture')`,
  `new URL(`, `getMetadata(`, `matchMedia(`, `IntersectionObserver`, `.plain.html`;
- compare the contract (inputs, output, side effects), not the body. Two functions with the
  same name can differ (`conditionVars` in the two validators returns a Set in one and an
  array in the other);
- check the build-time code too, if your helper is for Node.

## 2. What exists (runtime, `tcs-eds`)

The categories are conceptual. The project has no `utils/` or `helpers/` folder, and none
is needed to use them.

| Category | Need | Use | File |
|---|---|---|---|
| A. DOM | Build a block element (rows/cells) | `buildBlock(name, content)` (strings go through `innerHTML`: only for developer strings) | `scripts/aem.js` |
| A. DOM | Wrap bare text in cells | `wrapTextNodes(block)` (already done by `decorateBlock`) | `scripts/aem.js` |
| A. DOM | Move attributes / editor instrumentation to a replacement element | `moveAttributes(from, to, names)`, `moveInstrumentation(from, to)` | `scripts/scripts.js` |
| A. DOM | Icons | `decorateIcons(element, prefix)` | `scripts/aem.js` |
| A. DOM | In the editor? | `isEditor()` (exported in the migration round; same test as `document.querySelector('[data-aue-resource]')`, `JS-03`) | `scripts/scripts.js` |
| A. DOM | Load CSS / a classic script once | `loadCSS(href)`, `loadScript(src, attrs)`; both skip duplicates | `scripts/aem.js` |
| B. Content | Key/value block config | `readBlockConfig(block)` | `scripts/aem.js` |
| B. Content | Page metadata | `getMetadata(name)` | `scripts/aem.js` |
| B. Content | Text → class name / property name | `toClassName(text)`, `toCamelCase(text)` | `scripts/aem.js` |
| B. Content | Text → anchor id | `toAnchorId(text)` (section rule; block anchors use the `anchor-*` class instead) | `blocks/tcs-proxy/proxy-section/section-config.js` |
| B. Content | Fragment content | `loadFragment(path)` → decorated `<main>` or `null` | `blocks/tcs-containers/fragment/fragment.js` |
| B. Content | Authoring property parsing with fallbacks | `resolveSectionConfig(dataset)` (sections; the pattern to copy for a block config) | `blocks/tcs-proxy/proxy-section/section-config.js` |
| C. Presentation | Responsive image | `createOptimizedPicture(src, alt, eager, breakpoints)` | `scripts/aem.js` |
| C. Presentation | Theme mapping | CSS: `.theme-light` / `.theme-dark` tokens. No JS helper: blocks use role tokens (`css-design-system.md`) | `styles/global.css` |
| C. Presentation | Section classes | `STYLE_MODES`, `BACKGROUND_COLORS`, `CONTENT_WIDTHS` constants | `section-config.js` |
| C. Presentation | Breakpoints in JS | `window.matchMedia('(min-width: 37.5rem)')` (rem, matching the CSS); no shared helper (the header defines its own `isDesktop`) | |
| D. Block | Load / re-load a block | `loadBlock(block)` (grouped folders), `getBlockPath(name)` | `scripts/scripts.js` |
| D. Block | Mark a block | `decorateBlock(block)` | `scripts/aem.js` |
| D. Block | Block options (anchor, animation) | automatic in `loadBlock`; never re-implement | `scripts/scripts.js` |
| D. Block | Buttons | automatic in `decorateMain` (`decorateButtons`); never re-implement | `scripts/scripts.js` |

Never import these from `scripts/aem.js`: `loadBlock`, `loadSection`, `loadSections`,
`loadHeader`, `loadFooter`. They ignore `BLOCK_PATHS`, and nothing in the project calls them
(`function-catalog.md`).

Build-time (Node only): `model-composer.js` (`composeProxy`, `findByPointer`, `parseRef`,
`createReader`, `clone`, `CompositionError`) and the exports of `model-validator.js`
(`checkComponent`, `checkGovernance`, `fieldProblems`, `diffAdobeDocs`, `loadManifest`).
Folder: `blocks/tcs-proxy/shared/`, which `.hlxignore` keeps off the site.

## 3. Function standard

Every reusable utility has:

| # | Item | How |
|---|---|---|
| 1 | One responsibility | One verb, one result. If the JSDoc needs "and", split it. |
| 2 | A meaningful name | Verb first, same vocabulary as Adobe: `decorate*` (mutates DOM in place), `load*` (async, fetches or imports), `build*` / `create*` (returns a new detached element), `get*` / `read*` / `resolve*` (returns data, no DOM change), `to*` (pure conversion), `is*` / `has*` (boolean). |
| 3 | Defined inputs | JSDoc `@param` with type; options as one object with defaults: `fn(el, { eager = false } = {})`. |
| 4 | Defined return | JSDoc `@returns`. A `decorate*` returns nothing; a lookup returns `null` (not `undefined`, not an exception) when nothing is found. |
| 5 | Predictable behaviour | Same input → same output. No reading of `window.location` or the clock inside pure helpers: pass them in. |
| 6 | Error handling | Validate inputs at the boundary: wrong type or empty → documented fallback (`''`, `null`, `[]`, default value) plus, for author mistakes, a prefixed `console.warn` (`JS-12`). Throw only for programmer errors in build-time code. Never let a helper break the page (`ARCH-11`). |
| 7 | Minimal side effects | Pure where practical. If it changes the DOM, its name says so and it touches only the element it was given. No hidden global state; `WeakMap`/`WeakSet` keyed by element when state is needed (`JS-08`). |
| 8 | Documented dependencies | Relative imports with `.js` (`JS-02`); list browser APIs it needs (`IntersectionObserver`, `matchMedia`) and what happens without them. |
| 9 | Tests | Pure logic: `node:test` unit test (section 7). DOM logic: preview check with documented steps. |
| 10 | Usage example | In the JSDoc (`@example`) and in `function-notes.json` (`example`). |

Also:
- no hard-coded hosts or environment URLs: build URLs from `window.hlx.codeBasePath`,
  `window.location` or a parameter (`REPO-02`). This code serves every site of the
  repoless setup (`REPO-01`);
- no secrets or tokens in any frontend file (`SEC-04`); there is nothing secret a browser can
  keep;
- no browser DOM helpers in `tcs-edge-function` (no `document` at the edge: use
  `HTMLRewritingStream` or string rendering with escaping), and no Fastly modules in
  `tcs-eds`.

Template:

```js
/**
 * <One line: what it returns or does.>
 * @param {Element} block The block element
 * @param {Object} [options]
 * @param {boolean} [options.eager=false] Load images eagerly (LCP block only)
 * @returns {Element|null} The <thing>, or null when the block has none
 * @example const media = getBlockMedia(block, { eager: true });
 */
export function getBlockMedia(block, { eager = false } = {}) {
  if (!(block instanceof Element)) return null;
  …
}
```

## 4. Where a utility goes

| Utility | Location | Status |
|---|---|---|
| Used by one block | module-private function in `<name>.js` | convention (`ARCH-02`) |
| Pure values and logic for one feature, Node-testable | a `*-config.js` (or similar) next to the feature, no DOM access: `section-config.js` | verified pattern (`JS-13`) |
| Page-level decoration or loading | `scripts/scripts.js` | convention (`ARCH-05`) |
| Fragment loading | `loadFragment` in `blocks/tcs-containers/fragment/fragment.js` | the one allowed cross-block import (`ARCH-02`) |
| A DOM or content helper shared by two or more blocks | a new module under `scripts/` named by responsibility, for example `scripts/dom-helpers.js`, imported with `../../../scripts/<file>.js` | **proposed, not agreed.** No such module exists. Agree it with the team, then record it in the coding standards. Until then: keep it in the first block, and move it when the second block needs it. |
| Build-time helper (Node) | `blocks/tcs-proxy/shared/` or the feature's `tools/` | verified (not served) |
| API, secret, server-side HTML | `tcs-edge-function/src/lib/` | section 6 |

Group by responsibility. Don't create one large `utils.js`, and don't create folders only to
match the categories in section 2. Never put runtime code in `blocks/tcs-proxy/shared/`:
`.hlxignore` stops it being served, and the browser gets a 404 (`ARCH-03`).

## 5. Known duplication (found 2026-12-27; not changed)

| Duplicate | Where | Note |
|---|---|---|
| `same`, `rawUrl`, `fetchText`, `SUPPORTED_COMPONENTS` | `model-validator.js` and `section-model-check.mjs` | Identical or near-identical build-time helpers. `model-validator.js` already exports `SUPPORTED_COMPONENTS`. A refactor is optional and needs its own reviewed change (`CORE-10`: validators). |
| `conditionVars` | same two files | Same name, **different contract** (Set of the first `.` segment versus array split at `\|`). Not a duplicate: don't merge them blindly. |
| Fragment path from metadata | `header.js` and `footer.js` | `getMetadata(x)` → `new URL(meta, location).pathname` → fallback path. A `resolveFragmentPath(name, fallback)` helper would serve both; header and footer predate the standards (`CORE-14`). |
| Editor check | `isEditor()` in `scripts.js` (exported in the migration round, used by Columns Container, Modal, Separator); older code may still repeat the selector | Use `isEditor()` in new code. Resolved for new code. |
| Anchor rules | `ANCHOR_CLASS` (block option, `anchor-*`) in `scripts.js` and `ANCHOR_PATTERN` / `toAnchorId` (section) in `section-config.js` | Two features, two rules, on purpose. Don't mix them. |
| `loadHeader`, `loadFooter`, `loadSection(s)`, `loadBlock` | `aem.js` and `scripts.js` | Accepted fork (R-05, `ARCH-04`). Re-diff on every `aem.js` upgrade. |
| Rendition URLs | `imageSources()` in `proxy-section.js` and `createOptimizedPicture()` | Justified: a CSS background needs URLs, not a `<picture>`. Keep the widths in sync (750 / 2000). |

## 6. Edge Function utilities (`tcs-edge-function`)

Verified at `a84074d` (unmodified Adobe boilerplate). Runtime: Fastly Compute JS
(`@fastly/js-compute`), no DOM. Tests: mocha (`npm test` in that repository).

| Function | File | Purpose | Notes |
|---|---|---|---|
| `handleRequest(event)` | `tcs-edge-function/src/index.js` | Routes by path and method; catches errors and returns `response.error()` | Hello-world and `/weather` routes only |
| `SecretStoreManager.getSecret(key)` (static, singleton) | `tcs-edge-function/src/lib/config.js` | Reads a secret from the `secret_default` store: the bundled `secrets` JSON first, then the single key | Caches the bundle per instance; throws when missing |
| `log(req, resp)` | `tcs-edge-function/src/lib/log.js` | Logs method, URL and status; with `LOG_LEVEL=debug` also **all request and response headers** | Risk: debug logging includes `Authorization` and cookies. Never enable it in production; redact before reuse (`dynamic-edge-functions.md`). |
| `notFound()`, `error()` | `tcs-edge-function/src/lib/response.js` | 404 and 500 text responses | The test named "should return 503" asserts 500 |
| `weatherHandler(req, client)` | `tcs-edge-function/src/weather.js` | Sample: geolocation of the client IP → Open-Meteo API, cached 5 minutes | Sends the `API_TOKEN` secret as a Bearer header to a public API (sample only) |

Utilities a TCS Edge Function needs, from the validated prototype
(`examples/edge-composition-prototype.md`, documentation only, not in the repository):

| Category (section E of the brief) | Prototype function | Contract |
|---|---|---|
| HTML escaping | `escapeHtml(value)` | text → escaped for element content and attributes |
| URL validation | `safeHref(value)` | absolute `http(s)` URL or `''` (drops `javascript:`) |
| Request validation | `findInsertionPoints(html)`, the approved `SOURCES` list | only known source ids are composed |
| API requests / timeout | `withTimeout(promise, ms)`, `loadSource(id, getSecret)` | upstream call with a timeout; secret from the store |
| Data transformation, HTML generation | `renderListing(items, options)` | items → semantic, escaped `<ul>/<li>/<article>` |
| Response handling, caching | `composePage(req, …)`, `privateResponse(req)` | merged Surrogate-Key, short TTL; private: `no-store`, `noindex` |

Rules: secrets only through `SecretStoreManager` (never in `fastly.toml` for real values,
never in `tcs-eds`); every upstream call has a timeout and a fallback; every value that
reaches HTML is escaped; no import of `tcs-eds` browser code
(`dynamic-edge-functions.md` section 5, `templates/edge-function-checklist.md`).

## 7. Testing utilities

| Kind | How | Status |
|---|---|---|
| Pure `tcs-eds` helper | `node:test` + `node:assert/strict`, file `test/<source path>.test.mjs`, run `node --test <file>` (`TEST-05`). The first PR with tests adds the `test` script and a CI step. | No tests in the repo yet. Verified in validation R3-5. |
| `tcs-eds` helper that needs the DOM | Preview check (`TEST-03`): import the module on a test page and assert in the browser console or with Playwright; document the steps. jsdom only if the team agrees. | |
| Build-time helper | Covered indirectly by `npm run build:json` (the validators run on the real files) | |
| `tcs-edge-function` helper | mocha unit tests with the Fastly modules stubbed (`examples/edge-composition-prototype.md`, `test/compose-test.js`); local runtime check with `aio aem edge-functions serve` (Viceroy; `dynamic-edge-functions.md` section 4) | |

Test at least: normal input, every documented fallback (empty, wrong type, invalid value),
and that inputs aren't mutated.

## 8. Preventing breaking changes

1. Treat every exported function as a contract: name, parameters, return value and side
   effects.
2. Before changing one, list its consumers (`function-catalog.md` row 11, and
   `grep -rn "<name>" blocks scripts`). Remember this code serves every site (`REPO-01`).
3. Compatible changes only: a new optional parameter at the end with the old behaviour as
   default; a new function instead of changed semantics.
4. Removing or renaming: update every consumer in the same change, and say so in the report.
5. Re-run `node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs`
   and update `function-notes.json` for the changed function.

## 9. Checklist

`templates/utility-checklist.md`.
