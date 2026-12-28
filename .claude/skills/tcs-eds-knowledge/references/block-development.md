# New block development

Procedure for creating or changing an EDS block in this repository.
- **Rules:** coding standards `ARCH-01` to `ARCH-13`, `UE-02` to `UE-06`, `JS-*`, `CSS-*`, `A11Y-*`.
- **Checklist:** `templates/new-block-checklist.md`.
- **Verified:** 2026-12-27 at `635bf3c`. No content block exists yet, so the TCS Content
  group is empty and the examples below use a hypothetical `teaser`. `fragment` is the only
  authorable block in the repo; use it as the working reference.

## 1. The 20 steps

Steps 2, 3 and 17 come from decision AD-01 (`repository-boundaries.md`).

| # | Step | How, in this repo |
|---|---|---|
| 1 | Understand the requirement | Get the design (Figma frame), the content and its behaviour. Write down what authors must be able to change. |
| 2 | Classify | Static, dynamic public or dynamic private (`templates/static-dynamic-decision.md`). Record it in the report. |
| 3 | Select the repository | Static → everything in `tcs-eds`. Dynamic → presentation here, data and server-side HTML in `tcs-edge-function` (`html-stitching.md`). |
| 4 | Reuse first | Check `component-catalog.md`. Ask: can a styled Proxy Section with default content (text, title, image, button) do it (`ARCH-06`)? Can an option on an existing block do it (`block-variations.md`)? Create a block only when neither works. Then check what the page decorators already do for you (buttons, icons, block options: `decorators.md` section 4.1) and which helpers exist (`utilities.md` section 2). |
| 5 | Choose the group | Content blocks: `blocks/tcs-content/<name>/`. Blocks that hold other components: `blocks/tcs-containers/`. Page structure (not insertable): `blocks/tcs-structure/`. Never `blocks/tcs-proxy/` (proxies only) and never flat `blocks/<name>/` (the validator rejects it). |
| 6 | Content structure | Decide the rows and cells the block receives (`UE-02`). Every model field becomes one cell unless fields are grouped (`group_field`) or collapsed (suffixes `Title`, `Type`, `MimeType`, `Alt`, `Text`). Max 4 cells (`xwalk/max-cells`); the shared `classes_*` block options count as one. Don't end a stand-alone field name in a collapsing suffix (`no-orphan-collapsible-fields`, `universal-editor.md` section 3). Repeating items need a container plus an item model (`UE-05`). |
| 7 | Authoring properties | The smallest set of fields, with clear labels, descriptions and defaults. Use Adobe naming (`image` + `imageAlt`, `link` + `linkText`, `title` + `titleType`, `classes` for options). Mark fields `required` only if the block can't render without them. |
| 8 | Model file | `blocks/tcs-content/<name>/_<name>.json` with `definitions`, `models`, `filters` (template in section 2). Add the shared Additional properties tab after the block's own fields. |
| 9 | Registration | Automatic for the model and the definition: the globs in `models/_component-models.json` and `models/_component-definition.json` pick up `_*.json` in group folders. **Runtime loading is not automatic:** add `<name>: 'tcs-content/<name>'` to `BLOCK_PATHS` in `scripts/scripts.js`. |
| 10 | Allowed-child filters | To make the block insertable, add its id to the parent container's filter **and** to `component-governance.json`. For `section` append it after the existing ids, in the same order in both (section 4). A container block adds its own filter plus a `containers` entry. |
| 11 | Decoration | `blocks/tcs-content/<name>/<name>.js` default export `decorate(block)`. Read rows and cells, add classes, keep authored nodes, and call `moveInstrumentation` when you replace an element (section 3). Follow the ten steps and rules in `decorators.md` section 4; `decorate` runs once per element, on a fresh copy in the editor (`decorators.md` section 5). |
| 12 | Block CSS | `<name>.css`, every selector scoped under `.<name>` (never `.<name>-container`/`-wrapper`, which belong to sections). Always create the file, even if it's empty: `loadBlock` requests it. |
| 13 | Design tokens | Use the semantic tokens from `styles/global.css` (`css-design-system.md`). No hex values, px font sizes or literal spacing. |
| 14 | Responsive | Mobile first; `@media (width >= 37.5rem)` and `(width >= 75rem)`. Test at 320, 600, 900, 1200 and 1440 px. Inside Full Width sections use `.content-layout` to align with Fixed Width content. |
| 15 | Accessibility | WCAG 2.2 AA (`accessibility.md` section 3). Semantic elements, one heading level per role, focus visible (global focus tokens), keyboard operable, 24 px targets, `prefers-reduced-motion` respected (`A11Y-*`). |
| 16 | Validate authoring and rendering | On the branch (`?ref=<branch>`): the block is in the add menu where expected, every field edits and re-renders without a reload, existing instances still render (`UE-09`). Report **NOT RUN** without author access. |
| 17 | Edge integration (dynamic only) | Implement the integration contract in `tcs-edge-function` (`html-stitching.md` section 3, `templates/edge-function-checklist.md`). The block decorates composed markup and keeps the authored fallback; it never calls the API. |
| 18 | Regression tests | `npm run build:json` (all checks), `npm run lint`, preview checks, crawler checks (`testing.md` sections 2, 7). |
| 19 | Document | A JSDoc header in `<name>.js` (content contract, options). Run the catalog generator, add a `catalog-notes.json` entry and a `CHANGELOG.md` line (`knowledge-maintenance.md`). |
| 20 | Report and wait | `templates/implementation-report.md` with changed files per repository; no commit, push or PR without approval (`CORE-12`). |

## 2. Starting templates (adapt; check the Fragment block for a working example)

`blocks/tcs-content/teaser/_teaser.json`:

```json
{
  "definitions": [{
    "title": "Teaser",
    "id": "teaser",
    "plugins": { "xwalk": { "page": {
      "resourceType": "core/franklin/components/block/v1/block",
      "template": { "name": "Teaser", "model": "teaser" }
    } } }
  }],
  "models": [{
    "id": "teaser",
    "fields": [
      { "component": "tab", "label": "Content", "name": "content" },
      { "component": "reference", "name": "image", "label": "Image", "multi": false },
      { "component": "text", "name": "imageAlt", "label": "Alt Text" },
      { "component": "richtext", "name": "text", "label": "Text" },
      { "component": "aem-content", "name": "link", "label": "Link" },
      { "component": "text", "name": "linkText", "label": "Link Text" },
      { "...": "../../../models/_additional-properties.json#/fields" }
    ]
  }],
  "filters": []
}
```

Expected cells: `image` (+ `imageAlt` collapsed), `text`, `link` (+ `linkText` collapsed)
makes 3 cells, within the limit of 4.

`blocks/tcs-content/teaser/teaser.js`:

```js
import { createOptimizedPicture } from '../../../scripts/aem.js';
import { moveInstrumentation } from '../../../scripts/scripts.js';

/**
 * Teaser: image, text, call to action.
 * Content contract: row 1 picture, row 2 rich text, row 3 link.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const [imageRow, textRow, linkRow] = block.children;
  const img = imageRow?.querySelector('img');
  if (img) {
    const picture = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    moveInstrumentation(img, picture.querySelector('img'));
    img.closest('picture').replaceWith(picture);
  }
  imageRow?.classList.add('teaser-media');
  textRow?.classList.add('teaser-body');
  linkRow?.classList.add('teaser-cta');
}
```

`scripts/scripts.js`:

```js
const BLOCK_PATHS = {
  header: 'tcs-structure/header',
  footer: 'tcs-structure/footer',
  fragment: 'tcs-containers/fragment',
  teaser: 'tcs-content/teaser',
};
```

## 3. Conventions found in the code

- Imports go up three levels from a grouped block: `../../../scripts/aem.js`,
  `../../../scripts/scripts.js`. Import `loadBlock`/`loadSections` from `scripts.js`, never
  from `aem.js` (the `aem.js` versions ignore `BLOCK_PATHS`).
- Fragment reuse: `import { loadFragment } from '../../tcs-containers/fragment/fragment.js'`
  (header and footer do this). Handle a `null` return (`ARCH-09`; header and footer don't
  yet, risk R-01).
- Universal Editor attributes: move them with `moveInstrumentation(from, to)` from
  `scripts/scripts.js` when an element is replaced (`UE-06`).
- Block options: `classes_*` fields of the Additional properties tab become classes
  (`anchor-*`, `hide-block`, `animate-*`, `padding-*`, `margin-*`). `scripts/scripts.js` and
  `styles/block-options.css` handle them for every block. Don't reuse those class names.
- Error handling: `loadBlock` catches exceptions in `decorate`, logs them and continues.
  Inside `decorate`, guard optional elements (`?.`) and leave authored content visible when
  data is missing (`ARCH-11`).
- Images: `createOptimizedPicture(src, alt, eager, breakpoints)` from `aem.js`, as
  `proxy-section.js` uses for background images.
- Before `decorate` runs, `decorateButtons` has already turned bold/italic links in the
  block into `a.button` inside `p.button-wrapper`, and `wrapTextNodes` has wrapped bare
  text in `<p>`. Plan the content contract with that in mind.
- Block-only helpers stay module-private in the block file; shared ones follow
  `utilities.md` section 4.
- Verified in round 3: the Teaser template above decorates once, survives a second call
  unchanged, and handles a block with one plain-text row or no rows without errors
  (validation R3-1, R3-4, R3-6).

## 4. Making a new block insertable in sections (risk R-11, resolved)

The README procedure: add the id to the section filter (`proxy-section.model.json`) and
to `containers.section.components` in `component-governance.json`.

Until the migration round (branch `feature/migrate-tcs-corp-blocks`), `check:section-model`
failed that procedure (R-11, reproduced by validation scenario 1 in
`../VALIDATION-REPORT.md`): it required the section filter to equal Adobe's filter. The
user agreed an extension of check 7 (`CORE-10`), so it now checks, in
`blocks/tcs-proxy/proxy-section/tools/section-model-check.mjs`:
- 7: the filter **starts with** the OOTB-derived list (proxy ids, minus the documented
  exclusions), unchanged;
- 7b: the ids after it are exactly the governance `containers.section.components` that
  aren't in that list, **in the same order**, and each is a TCS component in the
  `tcs-containers`, `tcs-content` or `tcs-structure` group (never an OOTB id, a proxy or a section).

What to do:
1. Build and preview the block first: code, model, `BLOCK_PATHS` and test content.
2. Append its id to the end of the section filter and to the end of
   `containers.section.components`, in the same order in both.
3. Run `npm run build:json` (both validators). First used for `embed`, `modal`, `separator`.

## 5. Changing an existing block

1. Find every use: run `grep -rn "<name>" blocks scripts styles`, check the filters and
   `BLOCK_PATHS`, and check authored pages where you have access.
2. The content contract (field names, model id, block name, option classes) is fixed. Add
   to it; don't rename (`UE-08`).
3. Header and footer CSS/JS predate the standards. Change only the lines you need
   (`CORE-14`).
4. Regression: `testing.md` section 3.
