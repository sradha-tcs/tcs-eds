# TCS proxy components: architecture

TCS customization of Adobe's out-of-the-box (OOTB) XWalk components without changing
Adobe's files.

Think of it in AEM terms: Adobe's `models/_*.json` files play the role of `/libs`, and
`blocks/tcs-proxy/` plays `/apps`. Edge Delivery has no overlay or `sling:resourceSuperType`
resolution for component models, and the installed build tool has no `extends` /
`superType` keyword. So each proxy is composed from Adobe's model by reference at build
time, and registered explicitly in place of the Adobe reference.

Two components in TCS Proxy are not proxies: **Proxy Text** and **Proxy Button** are
standalone TCS blocks. Their `*.model.json` files hold their own definition, models and
fields and reference no Adobe file (only the shared TCS Additional properties). Adobe's
Text and Button are still tracked in the manifest (`replacedByBlocks`), so a change to
Adobe's files is still caught (see "Standalone TCS blocks" below).

```
blocks/tcs-proxy/
  proxy-section/   Section: TCS fields, runtime and CSS (see its README)
  proxy-button/    Proxy Button: standalone TCS block (replaces Adobe's Button)
  proxy-image/     Image model proxy (no TCS fields yet, no runtime)
  proxy-text/      Proxy Text: standalone TCS block with a rich-text field and toolbar filter (replaces Adobe's Text)
  proxy-title/     Title model proxy (no TCS fields yet, no runtime)
  proxy-page/      Page metadata model proxy (page-level, not a block)
  shared/
    model-composer.js       deterministic composition, same rules as the build
    model-validator.js      validate | verify-baseline | compare (read-only)
    upstream-manifest.json  Adobe baseline, hashes, approved TCS extensions, TCS definition ids,
                            Adobe components replaced by a standalone TCS block (replacedByBlocks)
    component-governance.json  insertable components: groups, allowlist per container, hierarchy
    package.json            marks this folder as ES modules for Node
```

Proxy folders contain JavaScript or CSS only when the component needs runtime behaviour
or styling. Today only the section does. The validator fails if a proxy folder holds a
`.js` / `.css` file that the manifest doesn't list under `runtimeFiles`.

None of these files are served to the site (`.hlxignore`): `*.model.json`, `shared/*`,
`*.md`, `package.json`. The browser never loads `shared/`.

## What each Adobe model is

| Proxy | Adobe file | Adobe role | Model id | Insertable as (TCS definition) | How it renders |
|---|---|---|---|---|---|
| button (replaced) | `models/_button.json` | Default content component `core/franklin/components/button/v1/button` | `button` (kept, for existing buttons) | none: authors insert the standalone block `proxy-button` | Existing buttons: AEM writes `<p><strong\|em><a>`; `decorateButtons()` in `scripts/scripts.js` adds `button primary\|secondary\|accent` and `p.button-wrapper`; styled in `styles/global.css`. Proxy Button: see `proxy-button/README.md`. |
| image | `models/_image.json` | Default content component `core/franklin/components/image/v1/image` | `image` | `proxy-image` (Adobe `image`) | AEM writes `<picture>` with `imageAlt` as `alt`; Edge Delivery serves the optimized renditions. No project code. |
| text (replaced) | `models/_text.json` | Default content component `core/franklin/components/text/v1/text` | none (Adobe ships `models: []`) | none: authors insert the standalone block `proxy-text` | Existing default-content texts render as before. Proxy Text: see `proxy-text/README.md`. |
| title | `models/_title.json` | Default content component `core/franklin/components/title/v1/title` | `title` | `proxy-title` (Adobe `title`, template model `title`) | AEM writes `<h1>`–`<h6>` from `titleType` (h1 when empty). Styled in `styles/global.css`. |
| page | `models/_page.json` | Page-level model, shown when the page is selected (`<body data-aue-model="page-metadata">`) | `page-metadata` | none: never insertable | AEM writes `jcr:title`, `jcr:description`, `keywords` to `<head>`. Not a component or block. |
| section | `models/_section.json` | Section container | `section` | `proxy-section` (Adobe `section`) | `decorateSections()`, then the TCS proxy. See `proxy-section/README.md`. |

None of the five new proxies is an EDS block: none has a `blocks/<name>/<name>.js`
lifecycle, and none is decorated by `decorateBlocks()`.

## Composition (build time)

`npm run build:json` runs `merge-json-cli`, the boilerplate's own build. It resolves an
array item `{ "...": "file#/path" }` by inserting the referenced value. A path step on an
array selects the item whose `id` or `name` matches. Each proxy model file uses only that
form:

```json
{
  "definitions": [ { "...": "../../../models/_title.json#/definitions/title",
    "id": "proxy-title", "title": "Proxy Title" } ],
  "models": [ { "id": "title", "fields": [
    { "...": "../../../models/_title.json#/models/title/fields" }
  ] } ]
}
```

- Adobe's fields are copied in Adobe's current order, unchanged. New Adobe fields appear
  automatically, and changed Adobe fields are never overridden.
- An Adobe field can be left out only of a TCS model derived from Adobe's, never of
  Adobe's own model. `derivedModels` in the manifest records the derived model, its Adobe
  base, the reason and the approved `adobeFieldExclusions`. The derived model references
  the kept fields one by one, by name, in Adobe's order; the validator checks every other
  Adobe field is there, unchanged, and that Adobe's model is registered exactly as shipped.
  A definition opens a derived model only when `definitionModels` approves it. Today only
  the section has one: `proxy-section` (no `style`), opened by Proxy Section.
- An Adobe field's display can change only by approval, never how it is stored. The proxy
  references the field by name and adds the changed display keys next to the reference
  (`component`, `label`, `description`, `placeholder`; never `name`, `valueType` or
  `multi`), for example
  `{ "...": "../../../models/_page.json#/models/page-metadata/fields/jcr:description", "component": "textarea" }`.
  `adobeFieldOverrides` in the manifest records each one (model id → field name →
  `values` and `reason`). The validator requires the used overrides to equal the approved
  ones, compares the field with Adobe's plus the approved values, and warns when Adobe
  ships the same value (remove the override then). A model that overrides a field
  references Adobe's fields one by one, so a field Adobe adds later fails the build until
  it is added. Today only the page has one: Description (`jcr:description`) as a
  multi-line `textarea`.
- Approved TCS fields go after the reference, as literal JSON.
- A definition takes Adobe's definition by reference (resource type, template) and
  replaces only its `id` and menu `title` with the TCS ones. `merge-json-cli` puts the
  sibling keys in place of Adobe's; `id` and `title` are the only overrides the composer
  accepts. Both are recorded in the manifest (`definitionMap`, `definitionTitles`).
- When a TCS default must be added to Adobe's `template`, the definition also carries a
  `plugins` object. `merge-json-cli` merges one level only, so it replaces Adobe's
  `plugins` as a whole. The validator requires it to equal Adobe's `plugins` plus only the
  template keys approved in the manifest (`definitionTemplateDefaults`), and those keys
  may not change an Adobe key. If Adobe later changes the definition, the build fails until
  the proxy is reviewed.
  - Today only Proxy Section uses this: `template.name = "Proxy Section"`. A section added
    from Main is created with the Section Name "Proxy Section", which is the label AEM shows
    in the content tree. Authors can rename it.
- Not allowed (the validator fails): any other object with `"..."` plus other keys. `merge-json-cli`
  does not resolve references inside them and lets the other keys silently replace Adobe's
  values. Also not allowed: glob references, references to files other than the
  component's Adobe file, and `_*.json` file names under `blocks/tcs-proxy/` (the
  `blocks/**/_*.json` patterns would register them a second time).

## Standalone TCS blocks (Proxy Text, Proxy Button)

Adobe's text and button resources render only their own fields (rich text; link, text,
title and strong/em), so the spreadsheet options can't reach the page through them. Proxy
Text and Proxy Button are therefore EDS blocks (`core/franklin/components/block/v1/block`,
key-value) defined entirely by TCS:

- `proxy-text.model.json` / `proxy-button.model.json` hold the definition, the block model
  (and, for Text, the `proxy-text` filter that sets the rich-text toolbar) as literal JSON.
  The only references are to the shared TCS Additional properties
  (`models/_additional-properties.json`; Proxy Button references its fields one by one, to
  put Motion Speed and Animation Trigger after Animation type); a reference to an Adobe
  file fails the build.
- Proxy Button keeps the field names `link`, `linkText` and `linkTitle`, so the stored
  property names match Adobe's button.
- `replacedByBlocks` in the manifest records, for each replaced Adobe component: its file,
  `sha256` and last upstream change (so `verify-baseline` and `compare` still report Adobe
  changes), its definition ids (never registered), the TCS block that replaces it and why,
  and `keptModels` (Adobe models that stay registered exactly as shipped, for existing
  content). Adobe's `button` model is kept, registered directly as `./_button.json#/models`,
  so buttons already authored as default content keep their dialog; Text keeps none, as
  Adobe ships no Text model.
- The validator checks the block file defines exactly the replacement block with a block
  resource type, a name and its own model, reuses no Adobe model id, has a valid field
  schema, is registered once, and equals the generated files.

`model-composer.js` applies the same rules in memory. The validator uses it to prove the
generated `component-models.json` equals the intended composition (determinism: the same
Adobe file and the same proxy file always produce the same model), and to compose
against a newer Adobe model before adopting it.

## Registration (Universal Editor)

Universal Editor reads the generated `component-models.json`, `component-definition.json`
and `component-filters.json`. Files in `blocks/tcs-proxy/` are not discovered
automatically. The proxies are registered by replacing the Adobe reference, so each model
and each authoring entry exists once:

| File | Before | After |
|---|---|---|
| `models/_component-models.json` | `./_page.json#/models` | `../blocks/tcs-proxy/proxy-page/proxy-page.model.json#/models` |
| | `./_image.json#/models` | `../blocks/tcs-proxy/proxy-image/proxy-image.model.json#/models` |
| | `./_title.json#/models` | `../blocks/tcs-proxy/proxy-title/proxy-title.model.json#/models` |
| | `./_text.json#/models` | `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/models` (standalone block) |
| | `./_button.json#/models` | `./_button.json#/models` (kept, for existing buttons), then `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/models` (standalone block) |
| | `./_section.json#/models` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/models` (earlier change) |
| `models/_component-filters.json` | `./_section.json#/filters` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/filters` (earlier change) |
| | `main`: `section` | `main`: `proxy-section` |
| `models/_component-definition.json` | groups Default Content (`./_text.json`, `./_title.json`, `./_image.json`, `./_button.json`), Sections (`./_section.json`), Blocks (`../blocks/**/_*.json`) | groups TCS Proxy (the five `proxy-*.model.json#/definitions`), TCS Containers (`../blocks/tcs-containers/**/_*.json`), TCS Content (`../blocks/tcs-content/**/_*.json`), TCS Structure (`../blocks/tcs-structure/**/_*.json`) |

The order of the model entries is unchanged, so `component-models.json` is unchanged.
Model ids, resource types and persisted field names (`link`, `linkText`, `linkTitle`,
`linkType`, `image`, `imageAlt`, `title`, `titleType`, `jcr:title`, `jcr:description`,
`keywords`) are Adobe's. Only the authoring entries (definition ids) are TCS ids, and
content never stores those: AEM stores `sling:resourceType`, and its components emit the
model id themselves (`data-aue-model="button"`, `data-richtext-model="text"`). Authored
content needs no migration.

## Component governance (what authors can insert)

`component-governance.json` is the allowlist. Universal Editor offers a component in a
container only when the container's filter (`data-aue-filter`) lists its definition id.
Folder names don't control this; definition ids and filters do. So the validator checks
the generated files against the allowlist on every build.

Authoring groups (the add-component menu), each registered only from its own folder:

| Group | Folder | Components today |
|---|---|---|
| TCS Proxy | `blocks/tcs-proxy` | Proxy Text (`proxy-text`), Proxy Title (`proxy-title`), Proxy Image (`proxy-image`), Proxy Button (`proxy-button`), Proxy Section (`proxy-section`) |
| TCS Containers | `blocks/tcs-containers` | Fragment (`fragment`) |
| TCS Content | `blocks/tcs-content` | none yet (folder doesn't exist; new blocks there are picked up automatically) |
| TCS Structure | `blocks/tcs-structure` | none: header and footer are loaded from the nav and footer pages and are not insertable |

Adobe OOTB to TCS:

| Adobe OOTB (no longer registered) | Authors insert | Same resource type and model |
|---|---|---|
| `text` (Text) | `proxy-text` (Proxy Text, TCS Proxy) | no: standalone TCS block `.../block/v1/block`, model `proxy-text`, filter `proxy-text` (`replacedByBlocks`) |
| `title` (Title) | `proxy-title` (Proxy Title, TCS Proxy) | `.../title/v1/title`, `title` |
| `image` (Image) | `proxy-image` (Proxy Image, TCS Proxy) | `.../image/v1/image`, `image` |
| `button` (Button) | `proxy-button` (Proxy Button, TCS Proxy) | no: standalone TCS block `.../block/v1/block`, model `proxy-button` (`replacedByBlocks`); Adobe's `button` model stays registered |
| `section` (Section) | `proxy-section` (Proxy Section, TCS Proxy) | `.../section/v1/section`, `section`; new sections get Section Name "Proxy Section" |
| page (`page-metadata`) | not insertable: page properties only | `.../page/v1/page` |

Availability matrix (container: what the add menu offers):

Proxy Button replaces the earlier CTA Button component and provides the TCS button,
icon and text-link views. It is a standalone key-value block (see "Standalone TCS
blocks"): Adobe's button resource renders only link, text, title and strong/em.
Adobe's `button` is a documented filter exclusion in `proxy-section/upstream-baseline.json`;
its model stays registered, so existing default-content buttons render and stay editable.

| Container (filter id) | Proxy Text | Proxy Title | Proxy Image | Proxy Button | Proxy Section | Fragment |
|---|---|---|---|---|---|---|
| Main (`main`) | – | – | – | – | yes | – |
| Section (`section`) | yes | yes | yes | yes | – (no nested sections) | yes |
| Nested containers | none exist yet; each new filter must be added to the allowlist | | | | | |

Content-tree labels come from AEM, not from the menu title:
- Sections are labelled with their Section Name (Adobe's `name` field), or "Section" when
  it is empty. That's why Proxy Section sets a default name.
- Text, Title, Image and Button items keep AEM's labels.
- When Universal Editor inserts a TCS component, it stores the definition id on the node
  (`aueComponentId`, for example `proxy-section`). Content created before the change has
  no stored id and is matched by its resource type and model.

Rules the validator enforces:

- The definition groups are exactly the four TCS groups. Each group registers only its
  own folder, and every block `_*.json` with definitions sits in one of those folders.
- No Adobe OOTB definition id (`text`, `title`, `image`, `button`, `section`) is
  registered or offered by any filter. Each one is offered only as its TCS proxy or its
  replacing TCS block (`replacedByBlocks`) in TCS Proxy.
- One entry per component: no two definitions share a resource type, block name and
  model, and no two share a title, ignoring a "TCS" or "Proxy" prefix (such as "Button"
  and "Proxy Button").
- Every filter is in the allowlist and offers exactly the allowed components. A new
  container block fails the build until its filter is added to `containers`.
- Hierarchy:
  - sections only in `main`, and `main` offers only sections;
  - no container can be added inside itself;
  - `page-metadata` is never an insertable component.

Adding a TCS component:
1. Put the block under its group folder (`blocks/tcs-content/<name>/_<name>.json` etc.).
2. Add its id to the `components` of every container that should offer it, both in that
   container's filter (for example `proxy-section.model.json` for `section`) and in
   `component-governance.json`. For `section`, append it at the end of both lists, in the
   same order: `check:section-model` requires the filter to start with the OOTB-derived ids
   and the rest to match governance in order (checks 7 and 7b).
3. If it is a container, add its filter to `containers` with its own allowed children.
4. Run `npm run build:json`.

## Validation

`npm run build:json` runs `node blocks/tcs-proxy/shared/model-validator.js validate` and then
the section checks (`postbuild:json`). Any failure exits with code 1. It checks:

- JSON syntax of the manifest, Adobe files, proxy files, registration and generated files.
- Each Adobe file is unchanged since the baseline (sha256 in the manifest).
- Each proxy composes: references resolve, point only at its Adobe file, and use the
  supported form. Composition is deterministic.
- Backward compatibility:
  - every Adobe model is present with its model-level properties unchanged;
  - every Adobe field is present and deep-equal (name, type, default, required,
    validation, options, condition);
  - Adobe's field order is kept, and TCS fields come after Adobe's.
- TCS fields:
  - no reused Adobe names, no duplicates;
  - exactly the approved `tcsExtensions` in the manifest;
  - schema checks: supported component, required keys, known properties, valid
    `valueType`, booleans, regExp, options with unique values, defaults that exist in
    the options, condition variables that exist.
  - The same checks on Adobe fields report warnings only.
- Model ids match the manifest. Runtime files match the manifest.
- Standalone TCS blocks (`replacedByBlocks`): Adobe's file unchanged (sha256), the block
  file references no Adobe file, defines exactly its block with its own model and a valid
  field schema, and is registered once; Adobe's definitions and filters are not registered,
  and only the `keptModels` are, exactly as Adobe ships them.
- Registration:
  - each proxy is registered once, and its Adobe file is not registered directly;
  - Adobe definitions are registered once;
  - no `_*.json` file exists in `blocks/tcs-proxy/`.
- Generated files are up to date with the registration files (rebuilt in memory).
- No duplicate model, definition or filter ids. Each generated proxy model equals its
  composition. Adobe definitions are unchanged. Every `template.model` and every filter
  component exists.

- Component governance (see above).

`npm run check:proxy-models` runs the same check on its own.

## Upgrade procedure (new Adobe boilerplate release)

1. **Baseline.** Read `upstream.ref` in `upstream-manifest.json`. Run
   `npm run verify:proxy-baseline` to confirm the local Adobe files equal Adobe's at that
   ref (needs network).
2. **Compare.** Run `npm run compare:proxy-models -- --ref <tag|sha|main> --out /tmp/adobe-upgrade.md`.
   To review an Adobe release you downloaded, use `--dir <folder>` instead. The comparison
   only reads: it never writes models, and it refuses to write its report under `models/`,
   `blocks/`, `scripts/` or `styles/`.
3. **Read the report.** For each component it lists:
   - added, removed and changed fields;
   - changed defaults (`value`), validation rules, options, `required`, conditions and
     field order;
   - definition and filter changes, and new Adobe model files or registration
     references.

   Each item is marked `compatible`, `review` or `breaking`. Conflicts with TCS
   extensions are listed separately, for example Adobe adding a field with a TCS name,
   or a model id already used. The report also says whether each proxy still composes
   and validates against the new Adobe model. Exit code 2 means there are breaking
   changes or conflicts.
4. **Decide.** Breaking changes and conflicts are never adopted automatically. Typical
   resolutions:
   - rename the TCS field (only before content uses it);
   - drop the TCS field in favour of Adobe's;
   - stay on the old baseline.
   Record the decision in the pull request.
5. **Adopt.** Copy the new Adobe `models/_*.json` files byte-for-byte. Never edit them.
   Then update the manifest:
   - `upstream.ref`, `refDate`, `lastReviewedRef` and `lastReviewedOn`;
   - per component (`components` and `replacedByBlocks`): `upstreamLastChangedIn`,
     `sha256` and `modelIds` / `definitionIds` / `keptModels` if Adobe changed them. For a
     replaced component, decide whether the Adobe change should also go into the TCS block
     (it is not picked up automatically).

   For the section, also update `proxy-section/upstream-baseline.json` (the validator
   checks that both record the same ref) and follow `proxy-section/README.md`.
6. **Build.** `npm run build:json`. Validation must pass.
7. **Check.** Run `npm run verify:proxy-baseline`, `npm run lint`, and
   `npm run compare:proxy-models -- --ref <new ref>`, which must now report no differences.
8. **Regression test.** Run the scenarios below, on the preview and in Universal Editor.
9. **Review.** Open a pull request with the comparison report. Merge only after approval.

## Adding an approved TCS extension

1. Get approval for the property. List it in `tcsExtensions` for the component in the
   manifest.
2. Add the field after the `"..."` reference in `proxy-<name>.model.json`. Use a name
   Adobe doesn't use, and keep the field names it will be stored under.
3. Only if the property needs runtime behaviour or styling that global CSS can't provide,
   add `proxy-<name>.js` / `proxy-<name>.css`. List them in `runtimeFiles`, and document
   the one integration point (as the section does in `scripts/scripts.js`).
4. Run `npm run build:json` and `npm run lint`, then the regression scenarios.

## Regression scenarios

| Component | Scenario |
|---|---|
| Button | Proxy Button opens its Content, Style and Additional properties tabs as in the Proxy button sheet and renders each View (see `proxy-button/README.md`). Existing default-content buttons still show Link, Text, Title and Type; primary (`<strong>`) and secondary (`<em>`) links become buttons and their styles are unchanged. |
| Image | The image picker and Alt Text are shown. The alt text persists and renders on `<img>`. `<picture>` keeps its WebP sources and lazy loading below the fold. |
| Text | Proxy Text: inline rich-text editing works and the Style options apply (see `proxy-text/README.md`). Existing default-content texts: bold, italic, lists and links persist and render as before. |
| Title | Title and Title Type are shown. h1–h6 render as real headings, with ids and styles unchanged. |
| Page | Page properties show Title, Description and Keywords. `<title>`, `description` and `keywords` meta persist and publish as before. |
| Governance | Main offers only Section. Section offers Text, Title, Image, Button and Fragment, all TCS. Searching "Button", "Image", "Text" or "Title" finds one entry each, "Proxy …" in TCS Proxy. Page is not in any add menu. Existing content stays editable and can still be moved, copied and deleted. |
| General | One entry per component in the add menu. No console errors. The generated component files are unchanged unless a TCS extension was added. No new requests on page load. |
