# Decorator checklist

Decorator: `<function>`  Level: page / section / block  File: `<path>`  Branch: `feature/<topic>`

## Before code
- [ ] Classified (`static-dynamic-decision.md`). Dynamic data → `tcs-edge-function`; the decorator never calls an upstream API.
- [ ] Existing decorators read: `function-catalog.md`, `decorators.md` section 1. Reason why none can be extended stated.
- [ ] Right level (`decorators.md`): page only if every page, fragment and editor update needs it; section only for section classes, background and anchor; otherwise the block.
- [ ] Phase stated: eager (only if LCP needs it), lazy or delayed (`CORE-05`).
- [ ] Real markup inspected (`curl <page>.plain.html` or a local draft), including empty optional rows.

## Implementation
- [ ] Works on the element it was given only; no global selectors for content.
- [ ] Authored nodes moved, not recreated; `moveInstrumentation` on replaced elements (`UE-06`); no `innerHTML` with authored, URL or API values (`SEC-01`).
- [ ] Missing or invalid properties fall back to the default without an error; author mistakes logged with a prefixed `console.warn`.
- [ ] Idempotent: page/section decorators are safe to run twice on the same element; a block `decorate` works on a fresh copy; guards are keyed on the element (class, `WeakSet`), not module-wide flags.
- [ ] No duplicate wrappers, listeners, ids, classes, requests or observers (`decorators.md` section 5). Window/document listeners have an `AbortController` or a named function.
- [ ] Existing utilities reused (`utilities.md` section 2); a new helper follows `utility-checklist.md`.
- [ ] Page decorator added to `decorateMain` is also in the matching `editor-support.js` branches (`UE-07`).
- [ ] No more `aem.js` code copied (`ARCH-04`); `scripts/aem.js` unchanged (`CORE-01`).
- [ ] Accessibility: semantics kept, ARIA only for behaviour, keyboard, focus, reduced motion (`accessibility.md`).
- [ ] Public content still in the initial HTML; the decorator only enhances it (`ai-crawlability.md`).

## Validation
- [ ] `npm run lint` exit 0; `npm run build:json` if models changed.
- [ ] Preview: no console errors; `data-block-status` / `data-section-status` reach `loaded`; DOM as expected at 320/600/900/1200/1440.
- [ ] Second run: call the page/section decorator again (or `loadBlock` again) and compare `main.innerHTML`; no new requests (`testing.md` section 9).
- [ ] Missing-properties case on the preview (empty rows, invalid option values).
- [ ] Universal Editor update of the block/section (or NOT RUN + reason).
- [ ] `function-notes.json` entry, `generate-function-catalog.mjs` run, `CHANGELOG.md` line; report without commit/push/PR until approved.
