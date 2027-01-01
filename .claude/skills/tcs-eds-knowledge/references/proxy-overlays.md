# TCS proxy components (Adobe OOTB + TCS extension)

Authoritative detail: `blocks/tcs-proxy/shared/README.md` (architecture, validation,
upgrade procedure, regression scenarios) and `blocks/tcs-proxy/proxy-section/README.md`.
Rules: `CORE-01`, `UE-01`, `UE-08`. This file is the working summary. Verified 2026-12-27 at
`635bf3c`.

## 1. The mechanism (not an overlay)

The `/libs` → `/apps` comparison is only an analogy. Edge Delivery has no Sling overlays
and no `sling:resourceSuperType` for models, and `merge-json-cli` has no `extends`. The
proxy is plain file composition plus an explicit runtime hook:

```
Adobe OOTB foundation   models/_<name>.json (byte-identical to Adobe at the baseline ref; sha256 in the manifest)
        │  "..." references (merge-json-cli 1.0.4)
TCS proxy extension     blocks/tcs-proxy/proxy-<name>/proxy-<name>.model.json  (+ approved TCS fields)
        │  registered instead of the Adobe file in models/_component-*.json
Effective model         component-models.json / -definition.json / -filters.json (npm run build:json)
        │  read from /content/tcs-eds.resource/ by the author page
Universal Editor        dialog + add menu; AEM stores sling:resourceType + field values
        │  AEM renders markup → EDS
EDS rendering           Adobe decoration (scripts/aem.js), then TCS hook (proxy-section.js via decorateMain)
```

Supported reference forms (checked by `model-composer.js`):

| Form | Example | Effect |
|---|---|---|
| Whole list | `{ "...": "../../../models/_button.json#/models/button/fields" }` | every Adobe field, in Adobe's order. New Adobe fields arrive automatically. |
| One field by name | `{ "...": "../../../models/_section.json#/models/section/fields/name" }` | that field only. Used when an Adobe field is excluded. |
| Whole models array | `{ "...": "../../../models/_image.json#/models" }` | Adobe's models unchanged |
| Definition by id + overrides | `{ "...": "../../../models/_title.json#/definitions/title", "id": "proxy-title", "title": "Proxy Title" }` | Adobe's definition, with only `id`, `title` (and `plugins`) replaced. The overrides are shallow: `plugins` replaces the whole object. |

Proxy Text and Proxy Button are not proxies: they are standalone TCS blocks whose
`*.model.json` references no Adobe file (only the shared `models/_additional-properties.json`).
See section 3 (`replacedByBlocks`).

## 2. Adobe models at the baseline (`941e2bc`, upstream `main` unchanged on 2026-12-27)

| Adobe file (last upstream change) | Definition / resource type | Model and fields (control, default) | Rendering dependency | TCS proxy | TCS customisation |
|---|---|---|---|---|---|
| `_button.json` (`986b77f`) | `button`, `core/franklin/components/button/v1/button`, model `button` | `link` aem-content, `linkText` text, `linkTitle` text, `linkType` select (``/`primary`/`secondary`) | `decorateButtons()` in `scripts/scripts.js` (bold = primary, italic = secondary, both = accent) | none: replaced by the standalone block `proxy-button` (`replacedByBlocks`); Adobe's `button` model stays registered for existing buttons | n/a |
| `_image.json` (`986b77f`) | `image`, `.../image/v1/image`, no template model (the component emits `image`) | `image` reference, `imageAlt` text | Default content `<picture>`; `styles/global.css` media rules | `proxy-image` | id/title only |
| `_text.json` (`986b77f`) | `text`, `.../text/v1/text`, no model | none: inline rich text (`data-richtext-model="text"`) | `decorateButtons()`, `editor-support-rte.js` | none: replaced by the standalone block `proxy-text` (`replacedByBlocks`) | n/a |
| `_title.json` (`986b77f`) | `title`, `.../title/v1/title`, model `title` | `title` text, `titleType` select (`h1`–`h6`) | headings in `styles/global.css` | `proxy-title` | id/title only |
| `_page.json` (`39837e6`) | no definition (page model) | `page-metadata`: `jcr:title`, `jcr:description`, `keywords` (text) | AEM head metadata | `proxy-page` (models only) | none |
| `_section.json` (`b8486fc`) | `section`, `.../section/v1/section`, model `section` | `name` text, `style` multiselect (`highlight`) | `decorateSections()` (aem.js), then `decorateProxySections()` | `proxy-section` | derived model `proxy-section` (no `style`) + 10 TCS fields, template name "Proxy Section", own filter |

Adobe's section filter lists `hero`, `cards` and `columns`. These blocks aren't shipped here,
so they are recorded in `filterExclusions` in `proxy-section/upstream-baseline.json`.

## 3. Manifest keys (`blocks/tcs-proxy/shared/upstream-manifest.json`)

| Key | Meaning |
|---|---|
| `upstream.ref`, `refDate`, `lastReviewedRef/On` | Adobe baseline and the last review |
| `components.<key>.upstreamFile`, `sha256`, `upstreamLastChangedIn` | Adobe file, its hash and the last Adobe commit that changed it |
| `proxyModel`, `registers` | proxy file and the kinds it registers (`models`, `definitions`, `filters`) |
| `modelIds`, `definitionIds`, `definitionMap`, `definitionTitles` | expected ids; Adobe definition id → TCS id; menu titles |
| `tcsExtensions` | approved TCS field names (must equal the TCS fields in the proxy) |
| `derivedModels` (+ `basedOn`, `reason`, `adobeFieldExclusions`) | a TCS model built on an Adobe model, with Adobe fields left out by approval |
| `adobeFieldOverrides` (model id → field name → `values`, `reason`) | approved display changes of an Adobe field (`component`, `label`, `description`, `placeholder`), never its storage (`name`, `valueType`, `multi`) |
| `definitionModels` | the definition opens a derived model instead of Adobe's |
| `definitionTemplateDefaults` | extra `template` keys (for example `name`) that may not clash with Adobe's keys |
| `runtimeFiles` | the only `.js`/`.css`/`.mjs` allowed in the proxy folder |
| `replacedByBlocks.<key>` (`upstreamFile`, `sha256`, `upstreamLastChangedIn`, `definitionIds`, `replacedBy`, `blockModel`, `reason`, `keptModels`) | an Adobe component replaced by a standalone TCS block in TCS Proxy (today Text → `proxy-text`, Button → `proxy-button`): Adobe's file stays fingerprinted for upgrades, its definitions are never registered, `keptModels` (all of Adobe's models or none) stay registered exactly as shipped, and the block file must reference no Adobe file |

## 4. Procedures

### 4.1 Add a TCS field to a proxy (for example a button size)

1. Get approval. Pick a name Adobe doesn't use, because it is stored on the content.
2. Add the field after the Adobe reference in `proxy-<name>.model.json` (for the section,
   after the Adobe fields in the `proxy-section` model).
3. Add the name to `tcsExtensions` in the manifest. The validator fails if the two
   differ.
4. Rendering: if global CSS can't do it, add `proxy-<name>.js`/`.css`, list them in
   `runtimeFiles`, and wire one documented integration point (as `decorateProxySections`
   does in `scripts/scripts.js` and `scripts/editor-support.js`).
5. Run `npm run build:json` and `npm run lint`, then the regression scenario for the
   component (shared README).

Checklist: `templates/proxy-checklist.md`.

### 4.2 Leave an Adobe field out of a TCS dialog

Use this only through a derived model (as the section does for `style`):
1. Add a TCS model with a new id. Reference the kept Adobe fields one by one, in Adobe's
   order.
2. Record it in `derivedModels`, with `basedOn`, `reason` and `adobeFieldExclusions`.
3. Point the definition at it (`definitionModels`), with the full `plugins` object in the
   definition.

Consequence: content saved with the old model id keeps Adobe's dialog. Today that applies
to every section created before PR #9. Decide with the user whether that's acceptable
before you start. Content migration is never done without approval.

### 4.2a Change how an Adobe field is shown

Only display keys (`component`, `label`, `description`, `placeholder`), never how the value
is stored (`name`, `valueType`, `multi`). Added 2026-12-30 for the page Description.
1. Get approval. In the proxy, reference Adobe's fields one by one by name, and add the
   changed keys next to the field's reference:
   `{ "...": "../../../models/_page.json#/models/page-metadata/fields/jcr:description", "component": "textarea" }`.
2. Record it in `adobeFieldOverrides` with the same `values` and a `reason`.
3. Run `npm run build:json`. When Adobe later ships the same value, the validator warns:
   remove the override.

### 4.3 Add a default to Adobe's template

Add the key to `definitionTemplateDefaults` and to the definition's `plugins.xwalk.page.template`.
The key must not exist in Adobe's template.

### 4.4 Add a new proxy

Add a manifest entry, a `blocks/tcs-proxy/proxy-<name>/` folder with a `README.md` and a
`proxy-<name>.model.json` (never `_*.json` in `tcs-proxy`), a registration change and an
`ootbReplacements` entry. Follow the shared README.

### 4.5 Runtime decoration of proxy components

Proxies change the authoring models only. At runtime, AEM renders the same markup as for
Adobe's component, and the same decorators handle it (verified at `b1e9c29`,
`decorators.md`, `function-catalog.md`):

| Proxy | Rendered as | Decorated by |
|---|---|---|
| Proxy Title, Proxy Image | default content (`<hN>`, `<picture>`) | `decorateMain()`: `decorateIcons` (icons in text). No block JS or CSS. |
| Proxy Text, Proxy Button (standalone TCS blocks) | key-value block `div.proxy-text` / `div.proxy-button` | `loadBlock()` via `BLOCK_PATHS` → `proxy-text.js` / `proxy-button.js` |
| Existing default-content buttons | a link in `<p>` with `<strong>` / `<em>` | `decorateButtons()` → `p.button-wrapper > a.button.primary/secondary/accent` |
| Proxy Section | a section with `data-*` properties | Adobe `decorateSections()`, then TCS `decorateProxySections()` |
| Proxy Page | page metadata in `<head>` | `getMetadata()` readers (header `nav`, footer `footer`, `decorateTemplateAndTheme`) |

So a TCS field on a default-content proxy needs a runtime change only if it must change
the markup or behaviour. Then the change goes into the existing page decorator for that
content (for example `decorateButtons` for a button size class), mirrored in
`editor-support.js` (`UE-07`), and never into `scripts/aem.js` (`CORE-01`). A TCS field
that only stores a class (`classes_*`) needs no JavaScript: style it in CSS.

## 5. Validation

| Command | Proves |
|---|---|
| `npm run build:json` | composition, Adobe files unchanged, TCS fields equal the manifest, registration, generated files current, governance, section-specific checks |
| `npm run verify:proxy-baseline` | local Adobe files equal Adobe's at `upstream.ref` (network) |
| `npm run compare:proxy-models -- --ref main` | read-only report of Adobe changes since the baseline; exit 2 = needs a decision |
| `npm run compare:section-model` | the same for the section, plus the `aem.js` functions the proxy depends on |

## 6. Incorporating an Adobe boilerplate update

Follow "Upgrade procedure" in `blocks/tcs-proxy/shared/README.md` (9 steps) and, for the
section, `proxy-section/README.md`. In short:
- verify the baseline, compare, decide on every `breaking`/conflict item;
- copy Adobe files byte-for-byte, update the manifest and `upstream-baseline.json`;
- run `build:json`, `verify:proxy-baseline` and `lint`;
- run the regression scenarios, then open a PR with the report.

`scripts/aem.js` upgrades must also be merged by hand into the forked `loadBlock`,
`loadSection`, `loadSections`, `loadHeader` and `loadFooter` in `scripts/scripts.js`
(`ARCH-04`, risk R-05). After the upgrade, run
`node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs`: new,
removed or re-signed Adobe functions show up in the diff of `function-catalog.md`. Re-run
the decorator second-run check (`testing.md` section 9).
