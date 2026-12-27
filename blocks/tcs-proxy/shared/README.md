# TCS proxy components: architecture

TCS customization of Adobe's out-of-the-box (OOTB) XWalk components without changing
Adobe's files.

Think of it in AEM terms: Adobe's `models/_*.json` files play the role of `/libs`, and
`blocks/tcs-proxy/` plays `/apps`. Edge Delivery has no overlay or `sling:resourceSuperType`
resolution for component models, and the installed build tool has no `extends` /
`superType` keyword. So each proxy is composed from Adobe's model by reference at build
time, and registered explicitly in place of the Adobe reference.

```
blocks/tcs-proxy/
  proxy-section/   Section: TCS fields, runtime and CSS (see its README)
  proxy-button/    Button model proxy (no TCS fields yet, no runtime)
  proxy-image/     Image model proxy (no TCS fields yet, no runtime)
  proxy-text/      Text model proxy (Adobe ships no Text model; no runtime)
  proxy-title/     Title model proxy (no TCS fields yet, no runtime)
  proxy-page/      Page metadata model proxy (page-level, not a block)
  shared/
    model-composer.js       deterministic composition, same rules as the build
    model-validator.js      validate | verify-baseline | compare (read-only)
    upstream-manifest.json  Adobe baseline, hashes, approved TCS extensions
    package.json            marks this folder as ES modules for Node
```

Proxy folders contain JavaScript or CSS only when the component needs runtime behaviour
or styling. Today only the section does. The validator fails if a proxy folder holds a
`.js` / `.css` file that the manifest doesn't list under `runtimeFiles`.

None of these files are served to the site (`.hlxignore`): `*.model.json`, `shared/*`,
`*.md`, `package.json`. The browser never loads `shared/`.

## What each Adobe model is

| Proxy | Adobe file | Adobe role | Model id | Definition | How it renders |
|---|---|---|---|---|---|
| button | `models/_button.json` | Default content component `core/franklin/components/button/v1/button` | `button` | `button` (template model `button`) | AEM writes `<p><strong\|em><a>`. `decorateButtons()` in `scripts/scripts.js` adds `button primary\|secondary\|accent` and `p.button-wrapper`. Styled in `styles/global.css`. |
| image | `models/_image.json` | Default content component `core/franklin/components/image/v1/image` | `image` | `image` | AEM writes `<picture>` with `imageAlt` as `alt`; Edge Delivery serves the optimized renditions. No project code. |
| text | `models/_text.json` | Default content component `core/franklin/components/text/v1/text` | none (Adobe ships `models: []`) | `text` | Rich text edited inline (`data-richtext-model="text"`); AEM writes the stored HTML. No project code. |
| title | `models/_title.json` | Default content component `core/franklin/components/title/v1/title` | `title` | `title` (template model `title`) | AEM writes `<h1>`–`<h6>` from `titleType` (h1 when empty). Styled in `styles/global.css`. |
| page | `models/_page.json` | Page-level model, shown when the page is selected (`<body data-aue-model="page-metadata">`) | `page-metadata` | none | AEM writes `jcr:title`, `jcr:description`, `keywords` to `<head>`. Not a component or block. |
| section | `models/_section.json` | Section container | `section` | `section` | `decorateSections()`, then the TCS proxy. See `proxy-section/README.md`. |

None of the five new proxies is an EDS block: none has a `blocks/<name>/<name>.js`
lifecycle, and none is decorated by `decorateBlocks()`.

## Composition (build time)

`npm run build:json` runs `merge-json-cli`, the boilerplate's own build. It resolves an
array item `{ "...": "file#/path" }` by inserting the referenced value. A path step on an
array selects the item whose `id` or `name` matches. Each proxy model file uses only that
form:

```json
{ "models": [ { "id": "button", "fields": [
  { "...": "../../../models/_button.json#/models/button/fields" }
] } ] }
```

- Adobe's fields are copied in Adobe's current order, unchanged. New Adobe fields appear
  automatically, and changed Adobe fields are never overridden.
- Approved TCS fields go after the reference, as literal JSON.
- Text uses `{ "...": "../../../models/_text.json#/models" }`, so if Adobe ships a Text
  model it flows through unchanged.
- Not allowed (the validator fails): objects with `"..."` plus other keys. `merge-json-cli`
  does not resolve references inside them and lets the other keys silently replace Adobe's
  values. Also not allowed: glob references, references to files other than the
  component's Adobe file, and `_*.json` file names under `blocks/tcs-proxy/` (the
  `blocks/**/_*.json` patterns would register them a second time).

`model-composer.js` applies the same rules in memory. The validator uses it to prove the
generated `component-models.json` equals the intended composition (determinism: the same
Adobe file and the same proxy file always produce the same model), and to compose
against a newer Adobe model before adopting it.

## Registration (Universal Editor)

Universal Editor reads the generated `component-models.json`, `component-definition.json`
and `component-filters.json`. Files in `blocks/tcs-proxy/` are not discovered
automatically. The proxies are registered by replacing the Adobe reference, so each model
exists once:

| File | Before | After |
|---|---|---|
| `models/_component-models.json` | `./_page.json#/models` | `../blocks/tcs-proxy/proxy-page/proxy-page.model.json#/models` |
| | `./_image.json#/models` | `../blocks/tcs-proxy/proxy-image/proxy-image.model.json#/models` |
| | `./_title.json#/models` | `../blocks/tcs-proxy/proxy-title/proxy-title.model.json#/models` |
| | `./_text.json#/models` | `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/models` |
| | `./_button.json#/models` | `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/models` |
| | `./_section.json#/models` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/models` (earlier change) |
| `models/_component-filters.json` | `./_section.json#/filters` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/filters` (earlier change) |
| `models/_component-definition.json` | unchanged | Adobe definitions stay registered from Adobe's files |

The order of the entries is unchanged, so the generated files keep the same order. Model
ids, definition ids, resource types and persisted field names (`link`, `linkText`,
`linkTitle`, `linkType`, `image`, `imageAlt`, `title`, `titleType`, `jcr:title`,
`jcr:description`, `keywords`) are Adobe's. Authored content needs no migration, and
authors see one entry per component.

Definitions stay with Adobe because AEM's components emit the model id themselves
(`data-aue-model="button"`, `data-richtext-model="text"`). A TCS change that needs a
different definition (for example a TCS default in `template`) is a registration change:
add `definitions` to the proxy file, add `"definitions"` to `registers` in the manifest,
and switch the reference in `models/_component-definition.json`. The validator enforces
all three together.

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
- Registration:
  - each proxy is registered once, and its Adobe file is not registered directly;
  - Adobe definitions are registered once;
  - no `_*.json` file exists in `blocks/tcs-proxy/`.
- Generated files are up to date with the registration files (rebuilt in memory).
- No duplicate model, definition or filter ids. Each generated proxy model equals its
  composition. Adobe definitions are unchanged. Every `template.model` and every filter
  component exists.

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
   - per component: `upstreamLastChangedIn`, `sha256` and `modelIds` / `definitionIds`
     if Adobe changed them.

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
| Button | Universal Editor shows Link, Text, Title and Type. Primary (`<strong>`) and secondary (`<em>`) links become buttons, plain links stay links, and the button styles are unchanged. |
| Image | The image picker and Alt Text are shown. The alt text persists and renders on `<img>`. `<picture>` keeps its WebP sources and lazy loading below the fold. |
| Text | Inline rich-text editing works. Bold, italic, lists and links persist and render as before. |
| Title | Title and Title Type are shown. h1–h6 render as real headings, with ids and styles unchanged. |
| Page | Page properties show Title, Description and Keywords. `<title>`, `description` and `keywords` meta persist and publish as before. |
| General | One entry per component in the add menu. No console errors. The generated component files are unchanged unless a TCS extension was added. No new requests on page load. |
