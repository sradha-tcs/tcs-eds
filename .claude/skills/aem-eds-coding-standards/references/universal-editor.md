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
  references ──> models/_{button,image,page,section,text,title}.json   Adobe: NEVER EDIT (composed by reference)
             ──> blocks/tcs-proxy/proxy-*/proxy-*.model.json            TCS proxies: models + proxy-* definitions
             ──> models/_additional-properties.json                     TCS "Additional properties" tab
             ──> blocks/tcs-{containers,content,structure}/**/_*.json   block definitions/models/filters
  governance ──> blocks/tcs-proxy/shared/component-governance.json      groups, insert allowlist per container
postbuild:json ──> model-validator.js validate + section-model-check.mjs validate
```

## UE-01 Never hand-edit generated or Adobe files (MUST)
- **Rule:** Edit sources only (`_*.json`, `*.model.json`, registration files). Run
  `npm run build:json`. Commit sources and the regenerated `component-*.json` together.
- **Rule:** Never edit `models/_button.json`, `_image.json`, `_page.json`,
  `_section.json`, `_text.json`, `_title.json`. To add a field to a default component,
  section or page, add it to the matching `blocks/tcs-proxy/proxy-*/*.model.json`
  **and** to `tcsExtensions` in `blocks/tcs-proxy/shared/upstream-manifest.json`
  (the validator requires both). Fields that store a value come after Adobe's; TCS tabs
  (layout only) may go anywhere, e.g. a first tab around Adobe's fields. Follow
  `blocks/tcs-proxy/shared/README.md`.
- **Rule:** Every other deviation from Adobe is an approved manifest entry, never an
  edit of Adobe's model:
  - **Leave out an Adobe field:** only in a TCS model *derived* from Adobe's, recorded
    in `derivedModels` with its base, reason and `adobeFieldExclusions`. The derived
    model references the kept fields one by one by name, in Adobe's order (for
    example `"../../../models/_section.json#/models/section/fields/name"`), so a field
    Adobe adds later fails the build until it is added or excluded. Adobe's own model
    stays registered exactly as shipped.
  - **Change how an Adobe field is shown (not how it is stored):** reference the field
    by name with the changed display keys next to the reference (`component`, `label`,
    `description`, `placeholder`; never `name`, `valueType` or `multi`), recorded in
    `adobeFieldOverrides` (model id → field name → `values`, `reason`). The model then
    references Adobe's fields one by one. Today: page Description as `textarea`.
  - **Point a definition at a derived model:** `definitionModels`.
  - **Add a TCS default to Adobe's `template`:** the definition carries a full
    `plugins` object (merge-json-cli replaces it as a whole), equal to Adobe's plus only
    the keys approved in `definitionTemplateDefaults`.
  - Today only Proxy Section uses these: model `proxy-section` without `style`, and
    `template.name = "Proxy Section"`.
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
- **Rule:** File name `_<block>.json` in the block folder. The definition must sit in
  one of the four TCS group folders, each registered as its own add-menu group in
  `models/_component-definition.json`: `blocks/tcs-content/` (content blocks),
  `blocks/tcs-containers/`, `blocks/tcs-structure/` (not insertable), and
  `blocks/tcs-proxy/` (proxies, which use `*.model.json` and must never contain
  `_*.json`). The proxy validator fails the build for a block definition anywhere else
  (for example a flat `blocks/<name>/`).
- **Rule:** Which components authors can insert where is governed by
  `blocks/tcs-proxy/shared/component-governance.json` (allowlist per container) and
  the filters. Authors insert `proxy-text`, `proxy-title`, `proxy-image`,
  `proxy-button` and `proxy-section`; Adobe ids (`text`, `title`, `image`, `button`,
  `section`) must never be registered or offered. Follow "Adding a TCS component" in
  `blocks/tcs-proxy/shared/README.md`: add the id to the container's filter (for
  `section`: `filters` in `blocks/tcs-proxy/proxy-section/proxy-section.model.json`,
  never `models/_section.json`) **and** to that container in
  `component-governance.json`; a new container block adds its own entry to
  `containers`.
- **Order (risk R-11, resolved in the migration round):** `check:section-model` check 7
  requires the section filter to *start with* Adobe's filter with proxy ids, minus
  `filterExclusions` in `proxy-section/upstream-baseline.json`. Check 7b (the agreed
  extension, CORE-10) requires the ids after it to be exactly the governance
  `containers.section.components` not in that list, in the same order, each a
  `tcs-containers`, `tcs-content` or `tcs-structure` component. So append a new id at the end of both
  lists. Never disable or weaken either check.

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
  (`section` and `proxy-section`: 12, because section properties render as
  section-metadata rows). Use element grouping to stay within it. Do not add per-model
  allowances for blocks.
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
  `<block>-item`, filter `{ "id": "<block>", "components": ["<block>-item"] }`. Add the
  filter to `containers` in `component-governance.json` with the same components, or
  the build fails. A container must not allow itself or sections.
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
  `decorateSections`, `decorateProxySections`, `buildColumnsSections`, `decorateBlocks`,
  `loadSections` on sections. New page-level decoration added to `decorateMain` must also
  be added here (as `decorateProxySections` and `buildColumnsSections` were).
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
- **Two section models coexist:** new sections use `proxy-section`; sections created
  earlier keep `section` (Adobe's dialog, including Style/Highlight) and their saved TCS
  values. Keep the `section` model registered as shipped, keep `.highlight` styling and
  the TCS section classes working for both, and never assume every section has the
  same fields. The filter id stays `section` for both.
- **Content-tree labels** come from AEM: sections show their Section Name ("Proxy
  Section" for new ones, "Section" when empty). Don't rely on menu titles for labels.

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
