# Sign-off checklists

Copy the checklists that apply into the report or PR. Tick only what was actually
done; mark the rest NOT RUN (reason) or N/A (reason).

## 1. Architecture validation
- [ ] Change type identified: global / block / model / tooling
- [ ] Files touched are the minimum needed; no unrelated edits
- [ ] `scripts/aem.js` and Adobe `models/_*.json` unchanged
- [ ] Block folder, file names and CSS class match the block name
- [ ] Grouped block registered in `BLOCK_PATHS` (`scripts/scripts.js`)
- [ ] No new fork of `aem.js` logic; extensions wrap Adobe functions
- [ ] Content stays server-rendered; JS decorates only
- [ ] Default content considered before a new block
- [ ] Variants implemented as options
- [ ] Third parties loaded lazily or delayed, never from `head.html`
- [ ] Failure of the block/fragment/fetch leaves the page usable
- [ ] Shared code impact on other sites assessed (repoless)

## 2. Coding standards
- [ ] `decorate(block)` default export with JSDoc
- [ ] Imports use relative paths with `.js`
- [ ] Optional rows/cells/fields guarded
- [ ] DOM built with DOM APIs; no unsafe `innerHTML`
- [ ] `moveInstrumentation` used when moving instrumented elements
- [ ] Event delegation; no duplicate listeners; cleanup in place
- [ ] Promises awaited or caught; `resp.ok` checked
- [ ] No new globals; observers disconnected
- [ ] Decoration idempotent (Universal Editor re-decoration)
- [ ] CSS scoped to the block; private names prefixed
- [ ] Semantic tokens; rem; no hard-coded colours/fonts/spacing
- [ ] Mobile first; `min-width` range queries at approved breakpoints
- [ ] No `!important` (except block options), no ID selectors
- [ ] No fixed heights on content; logical properties

## 3. Accessibility (WCAG 2.2 AA)
- [ ] Semantic HTML; heading levels preserved
- [ ] Links navigate, buttons act
- [ ] Images: alt from model; decorative `alt=""`
- [ ] Custom controls expose name, role, state
- [ ] Full keyboard operation; no trap; Esc closes overlays
- [ ] Focus visible (3:1) and not obscured by header/sticky elements (2.4.11)
- [ ] Focus moved into and back from menus/dialogs
- [ ] Targets ≥ 24 × 24 CSS px (2.5.8)
- [ ] Drag/swipe has single-pointer alternative (2.5.7)
- [ ] Text contrast 4.5:1 / 3:1 in all themes; non-text 3:1
- [ ] Reflow at 320 px / 400 % zoom; 200 % text; text spacing
- [ ] Reduced motion respected; auto-motion has pause
- [ ] Dynamic updates announced (live region)
- [ ] Automated scan run (tool, result)
- [ ] Manual keyboard check run
- [ ] Screen reader check run (or NOT RUN + required follow-up)
- [ ] Report says "no automated violations found", not "compliant"

## 4. Performance
- [ ] Loading phase stated
- [ ] LCP impact assessed; LCP image eager, others lazy
- [ ] CLS impact assessed; space reserved for late content
- [ ] INP impact assessed; no long tasks in handlers
- [ ] No new render-blocking resource or `@import`
- [ ] No preload / preconnect / fetchpriority / early hints
- [ ] No second origin before LCP
- [ ] Martech only in delayed phase, after consent
- [ ] Critical CSS/JS size before/after recorded (if touched)
- [ ] Lighthouse/PSI before and after, mobile and desktop (URL, date, numbers)
- [ ] Regressions investigated

## 5. Unit testing and lint
- [ ] `npm run lint` exit 0
- [ ] No lint rules disabled or relaxed; single-line disables justified
- [ ] `npm run build:json` all validator checks passed (model changes)
- [ ] Generated `component-*.json` committed
- [ ] Unit tests added for new pure logic (`node --test`), or N/A stated
- [ ] Preview: block loaded, no console errors, widths 320–1440
- [ ] Edge cases: empty optional fields, long text, many/one items
- [ ] Regression: header, footer, fragment, sections, block options
- [ ] Universal Editor: add, edit, existing instances (or NOT RUN + reason)

## 6. Repoless
- [ ] Sites using the code listed (or "unknown" stated)
- [ ] No site-specific code branches
- [ ] Site differences come from content or configuration
- [ ] No site configuration change without authorisation
- [ ] Each known site's branch URL checked for shared changes
