# Code review checklist (TCS EDS)

Use with the coding standards `references/code-review.md` (REV rules). Cite rule ids in comments.

## Scope
- [ ] Change matches the request; no unrelated edits (`REV-02`, `CORE-14`).
- [ ] Feature branch; no direct commits to `main` (`CORE-12`).

## Architecture
- [ ] Static/dynamic classification recorded; code in the right repository (`references/repository-boundaries.md`): no API calls or secrets in `tcs-eds`, no presentation code in `tcs-edge-function`.
- [ ] `scripts/aem.js` and Adobe `models/_*.json` unchanged (`CORE-01`; validator sha256 checks pass).
- [ ] No new runtime dependency, bundler, framework or `head.html` addition (`CORE-02`, `CORE-04`).
- [ ] Block in a TCS group folder and in `BLOCK_PATHS` (`CORE-08`).
- [ ] Variation implemented as an option, not a copy (`ARCH-07`).
- [ ] Loading phase and LCP/CLS/INP impact stated (`CORE-05`).
- [ ] New page-level decoration also added to `editor-support.js` (`UE-07`).

## Authoring
- [ ] Sources edited, `component-*.json` regenerated and committed (`UE-01`).
- [ ] No renamed/removed fields, model ids, option values, block names (`UE-08`).
- [ ] Filters and `component-governance.json` agree; no Adobe ids offered.
- [ ] Instrumentation preserved (`UE-06`).

## Code quality
- [ ] Optional content guarded; failures leave content visible (`ARCH-11`).
- [ ] Decoration idempotent: page/section decorators safe to run twice; block `decorate` works on a fresh copy and is only called through `loadBlock` (`JS-09`, `references/decorators.md` section 5).
- [ ] No duplicate helper: existing utilities reused (`JS-03`, `references/utilities.md`); a new one has a documented reason, a contract and a test (`TEST-05`).
- [ ] No duplicate listeners, observers, ids or requests; window/document listeners can be removed (`JS-05`, `JS-08`).
- [ ] Function catalog regenerated and `function-notes.json` updated for changed functions.
- [ ] CSS scoped, tokens only, rem, mobile-first; no `-container`/`-wrapper` block classes.
- [ ] Accessibility: semantics, keyboard, focus, contrast in both themes, reduced motion (`CORE-06`).
- [ ] No secrets; external HTML sanitised (`CORE-13`).
- [ ] Edge code: input allowlisted, timeouts, fallback, escaping, cache lifetime ≤ freshest data, private routes `private, no-store` + `noindex` (`templates/edge-function-checklist.md`).
- [ ] Public content present in the initial HTML (`templates/crawlability-checklist.md`).
- [ ] WCAG 2.2 AA for UI and for edge-generated HTML (`references/accessibility.md`).

## Evidence
- [ ] `npm run lint` and `npm run build:json` results with counts.
- [ ] Preview evidence (pages, widths), Universal Editor result or NOT RUN with reason.
- [ ] PR body has `URL for testing:` + branch preview URL.
- [ ] Knowledge base updated if needed (`references/knowledge-maintenance.md`).
