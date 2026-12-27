# Code review standards

Use for self-review (workflow STEP 7) and for reviewing PRs. Report each finding with
**severity**, **rule ID**, **file:line**, the problem and the fix.

| Severity | Meaning |
|---|---|
| Blocker | Breaks a MUST rule, existing content, the page, accessibility, security or performance targets. Do not merge. |
| Major | Breaks a SHOULD rule without reason, or a likely bug. Fix before merge. |
| Minor | Readability, naming, small duplication. |

## REV-01 Process (MUST)
- PR targets `main` from a feature branch; title and description match the scope.
- PR description includes a test URL `https://<branch>--tcs-eds--sradha-tcs.aem.page/<path>`
  for a page using the change (Adobe: required) and the validation table (TEST-09).
- Lint passes; PSI green (ideally 100) on mobile and desktop for the test URL.
- At least one approval; authors merge their own PRs after approval.

## REV-02 Scope (MUST)
- Only files needed for the request. No drive-by reformatting, property reordering,
  re-indenting or renames in functional PRs.
- Generated `component-*.json` changes match the source changes.

## REV-03 Checklist by area

**Architecture**
- [ ] No edits to `scripts/aem.js` or Adobe `models/_*.json` (CORE-01)
- [ ] New grouped block registered in `BLOCK_PATHS` (ARCH-03)
- [ ] Block code self-contained; shared code in the right global file (ARCH-02, ARCH-05)
- [ ] Variants are options, not copies (ARCH-07)
- [ ] No new runtime dependency; no third-party in head (ARCH-10, ARCH-13)

**JavaScript**
- [ ] Optional fields and failed fetches handled (JS-06, JS-07)
- [ ] No unsafe `innerHTML` (JS-04, SEC-01)
- [ ] Listeners not duplicated; cleanup for window/document listeners (JS-05)
- [ ] Idempotent decoration (JS-09)
- [ ] JSDoc and named constants (JS-11)

**CSS**
- [ ] Every selector scoped to the block (CSS-01)
- [ ] Semantic tokens, rem, no hard-coded colours (CSS-02, CSS-04)
- [ ] Mobile-first `min-width` range queries at 37.5rem / 75rem (56.25rem header) (CSS-03)
- [ ] No `!important`, no ID selectors, low specificity (CSS-07)
- [ ] Focus visible, targets ≥ 24 px, reduced motion (CSS-08, CSS-09)

**HTML / accessibility**
- [ ] Semantic elements; buttons vs links; heading levels preserved (HTML-02, HTML-03)
- [ ] Names, roles, states for custom controls (A11Y-01 4.1.2)
- [ ] Keyboard: operable, Esc closes, focus managed and not obscured (A11Y-02)
- [ ] Manual accessibility checks reported (A11Y-05)

**Performance**
- [ ] Six questions answered (performance.md)
- [ ] Nothing added to critical CSS/JS without measurement (PERF-03, PERF-04)
- [ ] No preload/preconnect/fetchpriority; no second origin before LCP (PERF-02, PERF-05)
- [ ] Martech only in delayed, after consent (PERF-10)

**Universal Editor**
- [ ] Model follows naming and max-cells; includes Additional properties tab (UE-04)
- [ ] Backward compatible with existing content (UE-08)
- [ ] Instrumentation kept when DOM is restructured (UE-06)
- [ ] `npm run build:json` passes and generated files committed (UE-09)

**Repoless / security**
- [ ] Sites affected listed and checked (REPO-01, REPO-06)
- [ ] No secrets; URLs validated; CSP intact (SEC-02, SEC-03, SEC-04)

## REV-04 Review output format
```markdown
| # | Severity | Rule | File:line | Finding | Fix |
|---|---|---|---|---|---|
```
End with: verdict (approve / changes requested), checks run by the reviewer, and
checks still required (with NOT RUN reasons).
