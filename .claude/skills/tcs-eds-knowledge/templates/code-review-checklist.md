# Code review checklist (TCS EDS)

Use with the coding standards `references/code-review.md` (REV rules). Cite rule ids in comments.

## Scope
- [ ] Change matches the request; no unrelated edits (`REV-02`, `CORE-14`).
- [ ] Feature branch; no direct commits to `main` (`CORE-12`).

## Architecture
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
- [ ] Decoration idempotent.
- [ ] CSS scoped, tokens only, rem, mobile-first; no `-container`/`-wrapper` block classes.
- [ ] Accessibility: semantics, keyboard, focus, contrast in both themes, reduced motion (`CORE-06`).
- [ ] No secrets; external HTML sanitised (`CORE-13`).

## Evidence
- [ ] `npm run lint` and `npm run build:json` results with counts.
- [ ] Preview evidence (pages, widths), Universal Editor result or NOT RUN with reason.
- [ ] PR body has `URL for testing:` + branch preview URL.
- [ ] Knowledge base updated if needed (`references/knowledge-maintenance.md`).
