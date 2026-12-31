---
name: tcs-eds-knowledge
description: TCS.com Reimagination knowledge base. Verified architecture, the static/dynamic decision, repository boundaries (tcs-eds for static EDS presentation, tcs-edge-function for AEM Edge Functions), component catalog and step-by-step procedures. Load it to plan or carry out work on blocks, variations, TCS proxy components, Universal Editor models/definitions/filters, the Proxy Section, page/section/block decorators and the decoration lifecycle, shared utility functions, global CSS, EDS native HTML, Edge Functions, server-side HTML composition, AI crawlability, WCAG 2.2 AA accessibility, testing, troubleshooting, Adobe boilerplate upgrades or developer onboarding. Use together with the aem-eds-coding-standards Skill (the rules); this Skill holds the how-to and the inventory.
---

# TCS.com Reimagination knowledge base

How the two repositories are built and how to change them safely. Every fact here was
read from the repositories or from Adobe's documentation. Each reference records what it
was verified against and marks what couldn't be verified as **NOT VERIFIED**.

- **Rules** (MUST/SHOULD, rule ids such as `UE-03`, `ARCH-07`):
  `.claude/skills/aem-eds-coding-standards/`. Load that Skill first.
- **Architecture decisions:** recorded in `references/repository-boundaries.md` (AD-01:
  static code in `tcs-eds`, dynamic code in `tcs-edge-function`, public content in the
  initial HTML; AD-02, Proposed: the vendored AEM Forms block and its browser submission).
- **This Skill:** the procedures, inventory, checklists and onboarding.
- **Accessibility:** WCAG 2.2 AA for all code, including HTML generated at the edge.

Verified on 2026-12-27:
- `tcs-eds` `main` at `b1e9c29` (references first written at `635bf3c`; each records its
  own revision);
- `tcs-edge-function` `main` at `a84074d`;
- Adobe baseline `adobe-rnd/aem-boilerplate-xwalk` at
  `941e2bcbf088bb3c282453eb352ef95ec47d39df`.

## 1. Workflow for every request

1. **Understand** the requirement: content, authors, design, data source.
2. **Classify** it as static, dynamic public or dynamic private
   (`templates/static-dynamic-decision.md`).
3. **Select the repository** (`references/repository-boundaries.md`):
   - static → `tcs-eds`;
   - API, secrets, server-side HTML → `tcs-edge-function`.
4. **Inspect existing blocks:** `references/component-catalog.md`; prefer default content,
   then a variation, then a new block (`ARCH-06`, `ARCH-07`).
5. **Inspect existing decorators:** `references/decorators.md` (lifecycle) and
   `references/function-catalog.md` (every function, its stage and callers).
6. **Inspect existing utilities:** `references/utilities.md` section 2 (what exists) and
   section 5 (known duplication).
7. **Identify reusable functionality.** Reuse before creating. A new decorator or utility
   needs a documented technical reason.
8. **Decide whether new decoration is needed:** none, an extension of an existing decorator,
   or a new one at the right level (page, section or block, `references/decorators.md`).
9. **Implement the smallest compatible change** in the selected repository, following the
   reference and its checklist in `templates/`. Don't refactor unrelated code (`CORE-14`).
   The code is the fact; summaries are not.
10. **Validate:**
    - functional, idempotency, accessibility, security, responsive and crawler checks
      (`references/testing.md`);
    - anything not run is reported as **NOT RUN** with the reason.
11. **Update the knowledge:** catalogs, notes, references and `CHANGELOG.md`
    (`references/knowledge-maintenance.md`).
12. **Present the changes for approval** with `templates/implementation-report.md`
    (changed files per repository). The following happen only when the user explicitly asks
    in the current message (`CORE-12`):
    - commit, push, or open or merge a PR;
    - deploy an Edge Function or run a pipeline;
    - preview, publish, or change AEM content.

## 2. What to load

| Request | Load | Checklist |
|---|---|---|
| Anything (first time) | `references/architecture.md`, `references/repository-boundaries.md`, `references/repository-structure.md` | `templates/static-dynamic-decision.md` |
| Which components exist, where they can go | `references/component-catalog.md` (generated), `references/component-governance.md` | |
| New static block | `references/block-development.md`, `references/static-eds-native-html.md`, `references/universal-editor.md`, `references/css-design-system.md` | `templates/new-block-checklist.md` |
| Change an existing block | `references/component-catalog.md`, `references/block-development.md` (section 5) | `templates/code-review-checklist.md` |
| Decorator (page, section or block), loading order, "runs twice" | `references/decorators.md`, `references/function-catalog.md` (generated) | `templates/decorator-checklist.md` |
| Helper or utility function, duplicate logic | `references/utilities.md`, `references/function-catalog.md` | `templates/utility-checklist.md` |
| Block variation | `references/block-variations.md` | `templates/variation-checklist.md` |
| Proxy component or Adobe field change | `references/proxy-overlays.md` | `templates/proxy-checklist.md` |
| Authoring field, definition, filter, allowed children | `references/universal-editor.md`, `references/component-governance.md` | |
| Section layout, theme, background, anchor | `references/section-development.md` | `templates/proxy-checklist.md` |
| CSS, tokens, responsive, media | `references/css-design-system.md` | |
| API data, dynamic listing, live content | `references/dynamic-edge-functions.md`, `references/html-stitching.md`, `references/examples/edge-composition-prototype.md` | `templates/edge-function-checklist.md`, `templates/crawlability-checklist.md` |
| Signed-in or personalised content | `references/dynamic-edge-functions.md` (section 6) | `templates/edge-function-checklist.md` |
| SEO, GEO, AI crawlers, "works without JavaScript" | `references/ai-crawlability.md` | `templates/crawlability-checklist.md` |
| Accessibility | `references/accessibility.md` | |
| Something is broken | `references/troubleshooting.md` | |
| Tests, regression, review | `references/testing.md` | `templates/code-review-checklist.md` |
| Adobe boilerplate update | `references/proxy-overlays.md` (section 6), `references/testing.md` | |
| Onboarding a person or agent | `references/developer-onboarding.md` | |

## 3. Facts that most often go wrong

- **No API calls in blocks.**
  - Public dynamic content is fetched, rendered and composed into the page by an Edge
    Function (`references/html-stitching.md`).
  - The block only decorates it and shows the authored fallback.
- **Composition happens only on the production domain** behind the Adobe Managed CDN.
  `*.aem.page`, `*.aem.live`, Universal Editor and local preview show the fallback.
  **No production CDN is configured yet** (gap G-13).
- **`tcs-edge-function` is still the unmodified Adobe boilerplate.** There is no TCS
  dynamic feature to copy yet; the validated pattern is in
  `references/examples/edge-composition-prototype.md`.
- **Header, footer and fragments load client-side**, so their links aren't in the initial
  HTML (gap G-12).
- **Grouped blocks need `BLOCK_PATHS`** in `scripts/scripts.js`. Import the loaders from
  `scripts/scripts.js`, not `scripts/aem.js` (the `aem.js` loaders are never called here).
- **A block's `decorate` runs once per element.** `loadBlock()`'s status guard is the only
  guard: never call `decorate` directly (the fragment and header aren't idempotent,
  `references/decorators.md` section 5). Page and section decorators are idempotent.
- **`decorateMain()` runs on every fragment and editor update too,** synchronously before
  the first paint. A page-level step added there must also go into `editor-support.js`
  (`UE-07`).
- **Adobe files are read-only:** `models/_{button,image,page,section,text,title}.json` and
  `scripts/aem.js`. Approved deviations are in
  `blocks/tcs-proxy/shared/upstream-manifest.json`.
- **Generated files:** `component-*.json` come from `npm run build:json`, which also runs
  both validators.
- **Insertion is allowlisted** by `blocks/tcs-proxy/shared/component-governance.json`.
  A new section child is appended to the section filter and governance in the same order;
  `check:section-model` checks it (R-11 resolved, `references/block-development.md` section 4).
- **Two section models:** `proxy-section` (new) and Adobe's `section` (existing). Both
  must keep rendering.

## 4. Keep it current

When a change touches blocks, decorators, utilities, models, filters, proxies, global CSS, Edge Functions,
composition or crawl-relevant delivery, follow `references/knowledge-maintenance.md`:

- run `node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs` and
  `node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs` (after any
  JavaScript change; add or update the entry in `scripts/function-notes.json`);
- run `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs`. Set
  `TCS_EDGE_FUNCTION_DIR` to a local clone to also check the `tcs-edge-function/…` paths;
- add a line to `CHANGELOG.md`.
