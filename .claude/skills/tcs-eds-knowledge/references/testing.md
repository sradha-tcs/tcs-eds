# Testing (repository-specific)

- **Rules:** coding standards `references/testing.md` (`TEST-01` to `TEST-09`, including
  the report table) and `CORE-11` (never claim a check that didn't run).
- **Verified:** 2026-12-27 at `635bf3c` (sections 1–4); sections 5–7 on 2026-12-27 at `1b4a531` and `tcs-edge-function` `a84074d`; section 9 at `b1e9c29`.

## 1. Automated checks available

| Check | Command | Expected today | Notes |
|---|---|---|---|
| Lint | `npm run lint` | exit 0 | ESLint (`.json,.js,.mjs`, including `plugin:xwalk`) + Stylelint. Dot folders (`.claude`, `.github`) are not linted: lint scripts there with `npx eslint --no-ignore <file>`. |
| Lint score | `node .github/scripts/lint-score.mjs` | `Lint score 100/100` | also runs in CI as "Show lint score" |
| Models + governance | `npm run build:json` | proxy/governance validator and section validator both "N/N checks passed" (counts grow; report the actual numbers) | regenerates `component-*.json`; commit them |
| Upstream | `npm run verify:proxy-baseline`, `npm run compare:proxy-models -- --ref main`, `npm run compare:section-model` | identical; "no conflicts or breaking changes" | network |
| Knowledge base | `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` | all PASS | both catalogs current, referenced paths and npm scripts exist |
| Function catalog | `node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs --check` | PASS | after any JavaScript change; also run by `check-knowledge.mjs` |
| Unit tests | `node --test test/` | all pass | `TEST-05`; pure logic only (Separator config, Embed URLs). Lint them with `npx eslint --no-ignore <file>` (the repo config ignores `test/`) |
| CI | GitHub Actions "Build" on push | npm ci, lint, lint score | validators are not in CI |

## 2. Preview checks (local server)

- Start it with `npx -y @adobe/aem-cli up --no-open` (in AEM Coder it is already running).
- Pages that exercise the current code:

| Page | Covers |
|---|---|
| `/` (home) | sections on Adobe's `section` model with TCS values (light-panel), a `highlight` section, an inserted Proxy Section (dark), buttons, titles, text |
| `/references/header-references/nav` | nav fragment content (header source) |
| `/references/footer-references/footer` | footer fragment content |

- **No pages yet for:** a block with options, Full Width, a background image, an anchor,
  or Light Mode None. Use temporary test content in `drafts/` (`--html-folder drafts`; not
  committed unless agreed) or DOM fixtures in the browser. Never edit production content
  in AEM to test.
- Check, with text-based inspection first (DOM snapshot, computed styles; screenshots
  only when pixels matter):
  1. `data-block-status="loaded"` and `data-section-status="loaded"`, and no console
     errors.
  2. The expected classes on `main > .section` and on the blocks.
  3. Computed `background-color`, `max-width` and `padding-inline` at 320, 600, 900, 1200
     and 1440 px.
  4. Header: desktop and mobile menu, Escape and focus. Footer renders.
  5. `prefers-reduced-motion` and 200 % zoom for UI changes.

## 3. Regression matrix by change area

| You changed | Re-check |
|---|---|
| `scripts/scripts.js` | every block loads; buttons (primary, secondary, accent); block options (anchor scroll, hide, animation, spacing); fragments; header/footer; Universal Editor live update; second-run and duplicate checks (section 9) |
| A block `decorate` or a shared helper | its consumers (`function-catalog.md` row 11); missing-property content; fresh-copy check (section 9) |
| `scripts/editor-support*.js` | Universal Editor: edit text inline, change a block field, change a section property, add/move/remove a component, without a full reload |
| `styles/global.css` / `default.css` | headings, text, links, buttons in both themes; sections Fixed/Full; `.highlight`; header/footer |
| `styles/block-options.css` / `_additional-properties.json` | each option on the fragment block |
| Proxy Section | both section models; each feature in section-development.md section 2; fragment in a dark section inherits |
| A proxy model | that proxy's regression row in `blocks/tcs-proxy/shared/README.md` |
| Registration / governance | the add menu: Main offers only Proxy Section; Section offers Proxy Text/Title/Image/Button and Fragment; no Adobe ids; page not insertable |
| Header / footer / fragment | nav and footer render on several pages; a missing fragment (expect R-01) |

## 4. Universal Editor checks

These need the branch pushed (user approval) and author access:
`https://author-p220207-e2271469.adobeaemcloud.com/content/tcs-eds/index.html?ref=<branch>`
opened in Universal Editor. Otherwise report **NOT RUN (branch not pushed / no author
access)**.

## 5. Accessibility

Follow `accessibility.md` section 5 for every UI change, and for Edge-generated HTML.
Report each check as passed, failed or **NOT RUN** with the reason.

## 6. Edge Function checks (`tcs-edge-function`)

| Check | Command | Expected |
|---|---|---|
| Unit tests | `npm test` (mocha; stub `fastly:*` with `registerHooks`) | all pass. Boilerplate today: 2 passing. Composition prototype: 9 passing |
| Build | `aio aem edge-functions build` (or `npx js-compute-runtime src/index.js bin/main.wasm`) | wasm under 100 MB |
| Local run | `aio aem edge-functions serve` (or `viceroy -C fastly.toml bin/main.wasm`) with `[local_server.backends]` pointing at a mock origin and, read-only, at `https://main--tcs-eds--sradha-tcs.aem.live` | see below |
| Composition | `curl -s http://127.0.0.1:7676/<page>` | dynamic items in `<main>`; `data-ef-status="rendered"` |
| Escaping | API mock returns `<script>`, `onerror` and `javascript:` values | rendered as text; the link dropped |
| Failure | mock timeout, 500 and an unknown id | page 200; fallback kept; `data-ef-status="fallback"`; `Surrogate-Control: max-age=60` |
| Passthrough | 404 page, CSS asset, a page without insertion points | unchanged (byte-identical for the real origin) |
| Cache headers | `curl -sI` | `Surrogate-Control` ≤ the shortest source ttl; merged `Surrogate-Key` with `listing-<id>` |
| Private route | without and with a token | 401 / 200, both `private, no-store`, `noindex`, no `Surrogate-Key` |
| Methods | `POST` | 405 |
| Deployed | the same checks against the production domain | **NOT RUN** until gap G-13 is closed (`dynamic-edge-functions.md` section 8) |

## 7. Crawler checks

Run `ai-crawlability.md` section 2 for any change to public content delivery:
- raw `curl`;
- headers;
- a JavaScript-disabled browser;
- structure;
- mobile;
- failure;
- private.

Use `templates/crawlability-checklist.md`.

## 8. Reporting

Use the `TEST-09` table (also in `templates/implementation-report.md`). Record:
- the exact commands and their exit codes;
- the check counts;
- the pages and widths checked;
- **NOT RUN** with a reason, and **N/A** with why.

## 9. Decorator and utility checks

For any change to a decorator, a block `decorate` or a shared helper
(`templates/decorator-checklist.md`, `templates/utility-checklist.md`). Verified in round 3
(`../VALIDATION-REPORT.md`). Run the snippets in the browser console on the preview page.

| Check | How | Expected |
|---|---|---|
| Lifecycle | snippet 1 | `[]`: every block and section `loaded`; no console errors |
| Second run (page, section) | snippet 2 | `true`; no new entries in the network panel |
| Second run (block) | `await s.loadBlock(block)` on a loaded block | DOM unchanged (status guard). Calling `decorate(block)` directly isn't a valid test: it bypasses the guard |
| Fresh copy (editor) | insert a copy of the block's authored markup (before decoration), then `decorateBlock(copy)` and `await s.loadBlock(copy)` | same DOM as the original; no duplicate ids |
| Duplicate ids | snippet 3 | `[]` (known exception: G-22) |
| Duplicate CSS / requests | snippet 4; the network panel shows one fetch per fragment | `[]` |
| Listeners | wrap `EventTarget.prototype.addEventListener` and `MediaQueryList.prototype.addEventListener` with a counter, then run the code under test again | no new listeners |
| Missing properties | test content with empty rows, missing rows and invalid option values (local `drafts/`) | no exception; authored content visible; a prefixed `console.warn` for author mistakes |
| Pure utility | `node --test test/<path>.test.mjs` (`TEST-05`) | all pass |
| Function catalog | run `generate-function-catalog.mjs` and review the diff of `function-catalog.md` (new callers, changed signature) | only the intended change |

```js
// 1. anything not loaded
[...document.querySelectorAll('[data-block-status],[data-section-status]')]
  .filter((e) => (e.dataset.blockStatus || e.dataset.sectionStatus) !== 'loaded');

// 2. page and section decorators a second time
const m = document.querySelector('main');
const before = m.innerHTML;
const s = await import('/scripts/scripts.js');
s.decorateMain(m);
await s.loadSections(m);
before === m.innerHTML;

// 3. duplicate ids
const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
ids.filter((v, i) => ids.indexOf(v) !== i);

// 4. duplicate stylesheets
const css = [...document.querySelectorAll('head link[rel=stylesheet]')].map((l) => l.getAttribute('href'));
css.filter((v, i) => css.indexOf(v) !== i);
```
