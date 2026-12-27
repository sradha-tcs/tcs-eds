# Universal Editor and AEM authoring standards

The content source is **AEM as a Cloud Service with Universal Editor** (XWalk,
`markup` content source). It is not document-based authoring. Authored content is
stored in AEM (`/content/tcs-eds`) and rendered by AEM into the HTML Edge Delivery
ingests.

Docs: [Content modeling for UE](https://www.aem.live/developer/component-model-definitions),
[Universal Editor blocks](https://www.aem.live/developer/universal-editor-blocks),
[AEM authoring](https://www.aem.live/docs/aem-authoring),
[xwalk lint rules](https://github.com/adobe-rnd/eslint-plugin-xwalk),
project: `blocks/tcs-proxy/shared/README.md`, `blocks/tcs-proxy/proxy-section/README.md`.

## How models are built here

```
models/_component-models.json      ─┐ registration (references)
models/_component-definition.json   ├─ merge-json-cli ──> component-models.json
models/_component-filters.json     ─┘  (npm run build:json)  component-definition.json
                                                               component-filters.json  (GENERATED)
  references ──> models/_{button,image,page,section,text,title}.json   Adobe: NEVER EDIT
             ──> blocks/tcs-proxy/proxy-*/proxy-*.model.json            TCS extensions of Adobe models
             ──> models/_additional-properties.json                     TCS "Additional properties" tab
             ──> blocks/**/_*.json                                      block definitions/models/filters
postbuild:json ──> model-validator.js validate + section-model-check.mjs validate
```

## UE-01 Never hand-edit generated or Adobe files (MUST)
- **Rule:** Edit sources only (`_*.json`, `*.model.json`, registration files). Run
  `npm run build:json`. Commit sources and the regenerated `component-*.json` together.
- **Rule:** Never edit `models/_button.json`, `_image.json`, `_page.json`,
  `_section.json`, `_text.json`, `_title.json`. To add a field to a default component,
  section or page, add it to the matching `blocks/tcs-proxy/proxy-*/*.model.json`
  **and** to `tcsExtensions` in `blocks/tcs-proxy/shared/upstream-manifest.json`
  (the validator requires both). Follow `blocks/tcs-proxy/shared/README.md`.
- **Why:** The validator compares Adobe files with sha256 baselines and keeps upgrades
  mechanical.

## UE-02 Content model first (MUST)
- **Rule:** For a new block, agree the model before code (Adobe's "three-phased block
  development": definition and model, then content, then decoration and styles).
- **Rule:** The model must be author-friendly and content-source agnostic: the
  smallest set of fields, clear labels and descriptions, sensible defaults, no
  technical jargon.
- **Do:** Write a short model spec in the PR: fields, types, which are optional, rows
  and cells produced, options.

## UE-03 Block definition (MUST)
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
  "models": [{ "id": "teaser", "fields": [ /* UE-04 */ ] }],
  "filters": []
}
```
- **Rule:** `resourceType` is `core/franklin/components/block/v1/block` and
  `template.name` is set ("If either the resource type or block name are missing, the
  block will not render"). No custom AEM components ("projects must not change the
  components and must not use custom components").
- **Rule:** File name `_<block>.json` in the block folder (picked up by
  `../blocks/**/_*.json`). Exception: `blocks/tcs-proxy/` uses `*.model.json` and must
  never contain `_*.json`.
- **Rule:** The effective section filter is `filters` in
  `blocks/tcs-proxy/proxy-section/proxy-section.model.json`, never `models/_section.json`.
- **Constraint (verified on `main`, 2026-12-27):** `npm run check:section-model` (part of
  `build:json`) requires that filter to equal Adobe's section filter minus the
  `filterExclusions` in `proxy-section/upstream-baseline.json`. **Adding a new TCS block
  to the section filter therefore fails the build today.** There is no approved
  mechanism for TCS additions on `main` yet (risk R-11).
  - Branch `feature/tcs-component-governance` (not merged) introduces
    `blocks/tcs-proxy/shared/component-governance.json` to govern which components can
    be inserted where, renames the default-content definitions to `proxy-*`, and plans
    a `blocks/tcs-content/` group. If it is merged, follow its README instead of this
    paragraph and update this Skill.
  - Until then, ask the user which option to take: (a) wait for that branch, or
    (b) first extend the section validator with a documented, approved mechanism for
    TCS filter additions (for example a `filterAdditions` list with reasons in
    `upstream-baseline.json`, mirroring `filterExclusions`), as its own reviewed change
    (CORE-10). Never disable or weaken the existing check. The block's code and model
    can be built and previewed before it is insertable.

## UE-04 Fields and naming (MUST)
- **Rule:** Use Adobe's field types (`text`, `richtext`, `reference`, `aem-content`,
  `select`, `multiselect`, `boolean`, `number`, `tab`, `container`, …) and naming
  conventions:

| Need | Fields |
|---|---|
| Image + alt | `image` (reference) + `imageAlt` (text) |
| Link | `link` (aem-content) + `linkText` + `linkTitle` + `linkType` (select: default, primary, secondary) |
| Heading | `title` + `titleType` (select h1–h6) |
| Grouped cell | `group_field` (underscore groups fields into one cell, e.g. `cta_link`, `cta_linkText`) |
| Options | `classes` or `classes_<name>` (become block classes) |

- **Rule:** Field-collapse suffixes are **Title, Type, MimeType, Alt, Text** (case
  sensitive). Do not use them for unrelated fields.
- **Rule:** ESLint `xwalk/max-cells`: a block model may produce at most **4 cells**
  (section: 12). Use element grouping to stay within it.
- **Rule:** Include the shared Additional properties tab in every block model, after
  the block's own fields, as the fragment block does:
  ```json
  { "...": "../../../models/_additional-properties.json#/fields" }
  ```
  Its classes (`anchor-*`, `hide-block`, `animate-*`, `padding-*`, `margin-*`) are
  handled globally; blocks must not reuse these class names.
- **Rule:** `required` only when the block cannot render without the field. Every
  optional field must be handled in JS (JS-07).

## UE-05 Container blocks and items (MUST)
- **Rule:** Repeating items (cards, slides, tabs) use a container block with an item
  model and a filter: block definition with `"filter": "<block>"`, item definition
  `<block>-item`, filter `{ "id": "<block>", "components": ["<block>-item"] }`.
- **Rule:** Key-value configuration blocks use `"key-value": true`.
- **Note:** Multi-field is enabled (`xwalk.json`): multi-value fields render as
  `<ul><li>` (or `<hr>`-separated for composite fields). Code must parse that markup.

## UE-06 Keep instrumentation (MUST)
- **Rule:** When JS moves or replaces an element that carries `data-aue-*` or
  `data-richtext-*` attributes, call `moveInstrumentation(from, to)` from
  `scripts/scripts.js`. When it only adds classes and wrappers, nothing is needed.
- **Why:** Without the attributes the element is no longer selectable or editable in
  Universal Editor.
- **Validate:** In Universal Editor, select each part of the block and edit it; the
  properties panel opens and the change applies without a full reload.

## UE-07 Live re-decoration (MUST)
- **Rule:** `scripts/editor-support.js` re-runs `decorateButtons`, `decorateIcons`,
  `decorateBlock`, `decorateRichtext`, `loadBlock` on edited blocks, and
  `decorateSections`, `decorateProxySections`, `decorateBlocks`, `loadSections` on
  sections. New page-level decoration added to `decorateMain` must also be added here
  (as `decorateProxySections` was).
- **Rule:** Decoration is idempotent (JS-09). Editor-only differences use the
  `[data-aue-resource]` check: for example animations are skipped and hidden blocks are
  faded, not removed.

## UE-08 Backward compatibility (MUST)
- **Rule:** Never rename or remove a field, model id, block name, option value or class
  that existing content uses. Additive changes only. Adobe: "keep your anticipated
  changes to the content structure backwards compatible with existing content."
- **Do:** Add new fields as optional with defaults; keep old option values working
  (map them in JS/CSS); use element grouping to add structure (it does not need content
  migration).
- **If a breaking change is unavoidable:** document the affected pages, a migration
  plan and author communication in the PR, and get approval first.
- **Removing a block from a filter** only stops new instances; existing ones still
  render and need the code. Remove code only after content is migrated.

## UE-09 Validation for model changes (MUST)
1. `npm run build:json` (runs both validators; must end with all checks passed).
2. `npm run lint` (includes `plugin:xwalk` rules).
3. Commit the regenerated `component-*.json`. The pre-commit hook rebuilds them only
   when a `_*.json` file is staged; for `*.model.json` changes run the build yourself
   (risk R-07).
4. On the branch: open the page in Universal Editor with `?ref=<branch>` and check: the
   component appears in the add menu where expected, every field edits, defaults
   apply, the block renders, and existing instances still render.
5. Mark the Universal Editor check **NOT RUN** if no author access is available.

## UE-10 Page properties and metadata (SHOULD)
- **Rule:** Page-level fields go in `blocks/tcs-proxy/proxy-page/proxy-page.model.json`
  (model id `page-metadata`) or a template model `<template>-metadata`.
- **Note:** AEM maps `cq:lastModified` → `modified-time`, publish time →
  `published-time`, `cq:tags` → `cq-tags`.

## UE-11 Preview and publish (MUST)
- **Rule:** Code changes reach a site through Git and AEM Code Sync; content changes
  through AEM publish. Agents never publish, preview or activate content, or change
  AEM Author, without an explicit request in the current message (CORE-12).
- **Rule:** Path mapping between AEM paths (`/content/tcs-eds/...`) and site URLs is
  part of the site/AEM configuration; do not change it from code. (No `paths.json` is
  in the repo; see project baseline.)
