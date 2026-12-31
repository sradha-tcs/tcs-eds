# Developer onboarding

- **Audience:** new and senior developers, technical leads, solution architects and AI
  coding agents.
- Every name, path and command below exists in the repositories (checked by
  `scripts/check-knowledge.mjs`).
- **Verified:** 2026-12-27.
  - `tcs-eds` at `1b4a531` (decorators and utilities at `b1e9c29`);
  - `tcs-edge-function` at `a84074d`.

## 1. Reading path by role

| Role | Read first | Then |
|---|---|---|
| New developer | `architecture.md`, `repository-boundaries.md`, `repository-structure.md`, `static-eds-native-html.md`, `decorators.md` section 1 | `block-development.md`, `css-design-system.md`, `utilities.md` section 2, exercises 1–3, 7 and 9 |
| Senior developer | `architecture.md`, `proxy-overlays.md`, `universal-editor.md`, `dynamic-edge-functions.md`, `decorators.md`, `utilities.md` | coding standards `references/code-review.md`, all exercises |
| Technical lead | `repository-boundaries.md`, `component-governance.md`, `testing.md`, `knowledge-maintenance.md` | open gaps in `VALIDATION-REPORT.md`, coding standards `project-baseline.md` |
| Solution architect | `architecture.md` section 1.1, `html-stitching.md`, `ai-crawlability.md`, `dynamic-edge-functions.md` section 8 | `VALIDATION-REPORT.md` (prerequisites, gaps G-11 to G-17) |
| AI coding agent | `SKILL.md` (this Skill), then the coding standards `SKILL.md` | only the references the task needs; always `templates/static-dynamic-decision.md` first; `function-catalog.md` before writing any function |

## 2. Topics and where they are

| # | Topic | Reference |
|---|---|---|
| 1 | Project architecture | `architecture.md` |
| 2 | Repository setup | section 4 below; `repository-structure.md` |
| 3 | Static/dynamic decision | `repository-boundaries.md`, `templates/static-dynamic-decision.md` |
| 4 | EDS native HTML | `static-eds-native-html.md` |
| 5 | Universal Editor | `universal-editor.md` |
| 6 | TCS component groups | `component-governance.md`, `component-catalog.md` |
| 7 | Proxy architecture | `proxy-overlays.md` |
| 8 | Block development | `block-development.md` |
| 9 | Variation development | `block-variations.md` |
| 10 | Edge Functions | `dynamic-edge-functions.md` |
| 11 | Server-side HTML composition | `html-stitching.md`, `examples/edge-composition-prototype.md` |
| 12 | AI crawlability | `ai-crawlability.md` |
| 13 | CSS standards | `css-design-system.md` |
| 14 | Testing | `testing.md` |
| 15 | Code review | `templates/code-review-checklist.md` |
| 16 | Approval workflow | section 6 below |
| 17 | Decorators and the decoration lifecycle | `decorators.md`, `function-catalog.md` |
| 18 | Shared utilities | `utilities.md`, `function-catalog.md` |

## 3. Essentials in fourteen points

1. **Two repositories.**
   - `tcs-eds`: static presentation.
   - `tcs-edge-function`: APIs, secrets, server-side HTML.
   - Never mix them (`repository-boundaries.md`).
2. **Classify first.** Static, dynamic public or dynamic private. Write the decision down
   before any code.
3. **HTML first.** Public content must be in the initial HTML. Blocks decorate; they never
   fetch business data from APIs.
4. **Platform.** EDS with AEM Universal Editor (XWalk). Content lives in AEM
   (`/content/tcs-eds`); AEM Code Sync deploys `tcs-eds`.
5. **Rendering.** `scripts/scripts.js` decorates the server HTML in three phases: eager,
   lazy, delayed.
6. **No build step** in `tcs-eds`. The only build is `npm run build:json` for the
   authoring JSON.
7. **Grouped blocks.** `blocks/tcs-{proxy,containers,content,structure}/`, loaded through
   `BLOCK_PATHS`.
8. **Adobe files are untouched.** TCS changes go through the proxies
   (`blocks/tcs-proxy/`).
9. **Allowlisted insertion.** Governed by `component-governance.json`.
10. **Sections carry the layout and theme.** Width Type, Text width, Style Mode, Background Color,
    Rounded Edge, Background Image, Anchor name.
11. **WCAG 2.2 AA** for all UI and all generated HTML (`accessibility.md`).
12. **Approval.** Nothing is committed, pushed, merged, deployed, previewed or published
    without explicit approval.
13. **Decorators enhance, never replace.** Page decorators (`decorateMain`) and section
    decorators run on every page, fragment and editor update and are idempotent. A block's
    `decorate` runs once per element through `loadBlock()`; never call it directly
    (`decorators.md`).
14. **Reuse before creating.** Look up `function-catalog.md` and `utilities.md` before
    writing a helper; a new one needs a reason, a contract and a test (`utilities.md`).

## 4. Setup

**`tcs-eds`:**
1. Clone it, then run `npm ci` (this also installs the husky pre-commit hook).
2. Start the preview with `npx -y @adobe/aem-cli up --no-open --forward-browser-logs`
   (`http://localhost:3000`).
3. Run `npm run lint` and `npm run build:json`. Both must pass on a clean `main`.
4. Create a branch: `git checkout -b feature/<topic>`.

**`tcs-edge-function`** (`dynamic-edge-functions.md` section 4):
1. Clone it and run `npm install`.
2. Install `@adobe/aio-cli` and `@adobe/aio-cli-plugin-aem-edge-functions`, then run
   `aio login` and `aio aem edge-functions setup`. Deployment needs the AEM Administrator
   profile; local work doesn't.
3. Run `npm test` (2 passing on `main`) and `aio aem edge-functions serve`
   (`http://127.0.0.1:7676`, routes `/hello-world`, `/weather`).

## 5. Exercises

Work on a branch, or in a scratch copy. Don't commit exercise work unless it's agreed.
Never change production content, and never deploy.

### Exercise 1: Create a static EDS content block

1. **Inspect first:** read `blocks/tcs-containers/fragment/_fragment.json` (definition,
   model, the Additional properties reference) and `fragment.js`. Find `fragment` in
   `BLOCK_PATHS` and in `component-filters.json`.
2. Classify the Teaser (static, class 1) with `templates/static-dynamic-decision.md`.
3. Follow `block-development.md` with the Teaser template:
   - create `blocks/tcs-content/teaser/` (`_teaser.json`, `teaser.js`, `teaser.css`);
   - add the `BLOCK_PATHS` entry.
4. Run `npm run build:json`. Optionally make it insertable (`block-development.md`
   section 4) and see `check:section-model` 7b check the order, then revert that step.
5. `curl` the test page's `.plain.html`: the Teaser text is already there before
   JavaScript runs.

**Done when** the block decorates on the preview, the build passes, and you can explain
why it wouldn't load without `BLOCK_PATHS`.

### Exercise 2: Add a block variation

1. Add the `classes` select from `block-variations.md` (`image-left` / `image-right`) to
   the Teaser.
2. Add CSS in a `min-width: 37.5rem` query.
3. Regenerate the catalog: the variation appears in row 9.
4. Remember that all `classes*` fields together count as one cell.

**Done when** you can name the four places a variation touches: model, block CSS,
optional JS, and validation.

### Exercise 3: Inspect a TCS proxy component

1. Read `blocks/tcs-proxy/proxy-button/proxy-button.model.json` and its entry in
   `blocks/tcs-proxy/shared/upstream-manifest.json`.
2. Run `npm run check:proxy-models`, then `npm run compare:proxy-models -- --ref main`.
3. In a scratch copy, add a field to `proxy-button.model.json`. The build fails until
   `tcsExtensions` lists it.
4. Editing `models/_button.json` instead fails the sha256 check.

**Done when** you can explain how a TCS field is added without touching Adobe's file
(`proxy-overlays.md` 4.1).

### Exercise 4: Create a sample Edge Function

In a scratch copy of `tcs-edge-function`:
1. Add a route `/api/sample` in `src/index.js` that returns JSON from a mock backend
   declared in `fastly.toml` `[local_server.backends]`.
2. Give it:
   - a timeout;
   - `GET` only (405 otherwise);
   - `Cache-Control: public, max-age=60`.
3. Read a secret through `SecretStoreManager.getSecret('API_TOKEN')` (the local value is
   in `fastly.toml`).
4. Add a mocha test that stubs `fastly:*` with `registerHooks`
   (`examples/edge-composition-prototype.md`).

**Done when** `npm test` passes and `curl -i http://127.0.0.1:7676/api/sample` shows the
JSON, the cache header and a 405 for `POST`.

### Exercise 5: Generate dynamic semantic HTML

1. Copy `compose.js`, `sources.js` and the tests from
   `examples/edge-composition-prototype.md` into the scratch copy.
2. Point the `eds` backend at a mock page that contains
   `<div class="dynamic-listing source-news">…fallback…</div>`.
3. Serve it, and check:
   - the list is composed;
   - a `<script>` title is escaped;
   - a `javascript:` URL is dropped;
   - a failing source keeps the fallback with `data-ef-status="fallback"`.
4. Check the cache headers: `Surrogate-Control` ≤ the source ttl, and a merged
   `Surrogate-Key`.

**Done when** all the checks in `testing.md` section 6 pass locally.

### Exercise 6: Validate the final page HTML without JavaScript

1. Run `curl -s <page URL> | sed -n '/<main>/,/<\/main>/p'` on:
   - the live home page;
   - your local composed page.
2. Open both in a browser with JavaScript disabled. Compare headings, links and text.
3. Note the gaps you see on the live page (empty `<header>`, no `lang`): G-11 and G-12 in
   `ai-crawlability.md`.

**Done when** you have filled in `templates/crawlability-checklist.md` sections A–C and
know why `*.aem.live` is `noindex`.

### Exercise 7: Run accessibility and responsive tests

1. On the home page preview, check at 320, 600, 900, 1200 and 1440 px:
   - the section `max-width`;
   - `padding-inline` (16/24/80px);
   - the header switching at 900px;
   - no horizontal scroll (use the console one-liner in `troubleshooting.md`).
2. Keyboard through the header (Tab, Enter, Escape). Focus must be visible and not hidden.
3. Emulate reduced motion, and zoom to 200 %.
4. Check the composed list from exercise 5 against `accessibility.md` section 4.
5. Optionally run Lighthouse or axe manually; automated results don't prove conformance
   (`CORE-06`).

**Done when** your results are in the `TEST-09` table format.

### Optional exercise 8: Validate Universal Editor authoring

With author access, open `/content/tcs-eds/index.html` in Universal Editor, select a
section, and compare its dialog with `component-models.json` (`section` or
`proxy-section`). Change nothing. Without access, mark it **NOT RUN**.

### Exercise 9: Trace the decoration lifecycle

1. Read `decorators.md` section 1 and find each step in `scripts/scripts.js`.
2. Make a local draft page (`drafts/`, served with `--html-folder drafts`) with three
   sections: default content with a bold link; a section with `section-metadata`
   (`stylemode` `dark`, `id` `Our Services!`) holding a Fragment block; a section with an
   invalid `sectionwidth`.
3. Load it and, in the network panel, put the requests in order: `scripts.js`,
   `proxy-section.js`, the fragment CSS and JS, the fragment and nav fetches, `delayed.js`.
4. Check the results: the bold link is `a.button.primary` in `p.button-wrapper`; the dark
   section has `theme-dark bg-dark-canvas` and `id="our-services"`; the invalid width fell
   back to `fixed-width` with a console warning.
5. Run snippet 2 of `testing.md` section 9: the second run changes nothing.

**Done when** you can say which function runs first, which runs per section and per
block, when block CSS loads, and why `decorate` must not be called directly.

### Exercise 10: Write a shared utility with a unit test

1. Search `function-catalog.md` and `utilities.md` section 2 for an existing helper first.
2. In a scratch copy, write a pure helper in a Node-importable module (the
   `section-config.js` pattern), with the JSDoc template from `utilities.md` section 3.
   Example: `resolveFragmentPath(metaValue, fallback)` for the duplicated header and footer
   logic (`utilities.md` section 5).
3. Write `test/<same path>.test.mjs` with `node:test`: normal input, empty input, an
   invalid URL, a protocol-relative URL. Run `node --test <file>`.
4. Run `generate-function-catalog.mjs --stdout` and find your function and its consumers.

**Done when** the tests pass, the function has a documented contract, and you can explain
why it isn't under `blocks/tcs-proxy/shared/`.

## 6. Code review and approval

- Review with `templates/code-review-checklist.md` and the coding standards
  `references/code-review.md`.
- **PRs:**
  - `tcs-eds` PRs go to `main` with `URL for testing:` and the branch preview URL;
  - `tcs-edge-function` PRs include the local test evidence, because nothing can be
    previewed until it is deployed.
- **Approval:** merges, deploys, pipeline runs, previews, publishes and content changes
  happen only when explicitly requested.
