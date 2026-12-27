# Block development checklist

Block: `<name>`  Group: `tcs-content` / `tcs-containers` / `tcs-structure`  Branch: `feature/<topic>`

## Before code
- [ ] Requirement, design and content written down. Authors' editable parts listed.
- [ ] Reuse checked: catalog, default content in a Proxy Section (`ARCH-06`), a variation of an existing block (`ARCH-07`). Reason for a new block stated.
- [ ] Content model agreed with the user (`UE-02`): fields, types, defaults, required, rows/cells (≤ 4; all `classes*` fields together count as one).

## Implementation
- [ ] Folder `blocks/<group>/<name>/` with `_<name>.json`, `<name>.js`, `<name>.css` (CSS may be empty, never missing).
- [ ] Definition: `core/franklin/components/block/v1/block`, `template.name`, `template.model` (`UE-03`).
- [ ] Model includes `{ "...": "../../../models/_additional-properties.json#/fields" }` last.
- [ ] `BLOCK_PATHS` entry in `scripts/scripts.js`.
- [ ] Insertable? Filter + `component-governance.json` updated, **or** R-11 raised with the user (`block-development.md` §4).
- [ ] `decorate(block)`: keeps authored nodes, guards optional fields, `moveInstrumentation` on replaced elements, idempotent.
- [ ] Imports from `../../../scripts/aem.js` / `../../../scripts/scripts.js` (loaders from `scripts.js`).
- [ ] CSS scoped to `.<name>`, role tokens only, rem, mobile-first `37.5rem` / `75rem`.
- [ ] Accessibility: semantic markup, headings, focus visible, keyboard, 24px targets, reduced motion.
- [ ] No new runtime dependencies, nothing in `head.html`.

## Validation
- [ ] `npm run build:json`: all checks passed (counts recorded).
- [ ] `npm run lint`: exit 0.
- [ ] Preview: loaded status, no console errors, 320/600/900/1200/1440, empty optional fields, both Style Modes, Fixed/Full Width.
- [ ] Universal Editor on `?ref=<branch>` (or NOT RUN + reason).
- [ ] Catalog regenerated, `catalog-notes.json` entry, `CHANGELOG.md` line, `check-knowledge.mjs` passes.
- [ ] Report in `templates/implementation-report.md`. No commit/push/PR without approval.
