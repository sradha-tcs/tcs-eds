# Utility checklist

Utility: `<function>`  Repository: `tcs-eds` / `tcs-edge-function`  File: `<path>`  Branch: `feature/<topic>`

## Reuse first
- [ ] Searched `function-catalog.md`, `utilities.md` section 2 and the code for the operation (not only the name).
- [ ] No existing helper fits; if one almost fits, extending it compatibly was considered (Adobe `aem.js` is never changed: wrap it).
- [ ] Documented reason for a new function (in the report).

## Placement
- [ ] Right repository: browser presentation → `tcs-eds`; secrets, upstream APIs, server-side HTML → `tcs-edge-function`.
- [ ] Right place (`utilities.md` section 4): one block → inside the block; pure feature logic → a Node-importable config module; shared by 2+ blocks → agreed shared module; build-time → `blocks/tcs-proxy/shared/` or `tools/`. Never runtime code in a not-served folder.
- [ ] Grouped by responsibility; no new catch-all `utils.js`; no folders created only for a category.

## Contract
- [ ] One responsibility; verb-first name in the project vocabulary (`decorate*`, `load*`, `build*`/`create*`, `get*`/`read*`/`resolve*`, `to*`, `is*`).
- [ ] JSDoc: purpose, `@param` with types and defaults, `@returns`, `@example` (`JS-11`).
- [ ] Invalid input → documented fallback, no exception in browser code; author mistakes warned with a prefix.
- [ ] Pure where practical; DOM changes only on the element passed in; no hidden global state (`JS-08`).
- [ ] No hard-coded hosts or environment URLs (`REPO-02`); no secrets in frontend code (`SEC-04`).
- [ ] `tcs-edge-function`: no DOM or `tcs-eds` imports; values escaped before they reach HTML; timeouts on upstream calls.
- [ ] No new dependency (`ARCH-13`).

## Tests and docs
- [ ] Pure logic: `node:test` file under `test/…/*.test.mjs` run with `node --test` (`TEST-05`); normal input, each fallback, no input mutation.
- [ ] DOM logic: preview steps documented; edge logic: mocha with Fastly modules stubbed.
- [ ] Every consumer (catalog row 11, grep) still works; compatible change only, or all consumers updated in the same change.
- [ ] `function-notes.json` entry; `generate-function-catalog.mjs` run; `check-knowledge.mjs` passes; `CHANGELOG.md` line.
- [ ] Report; no commit/push/PR without approval.
