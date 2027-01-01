# TCS proxy section

TCS-specific section properties on top of Adobe's out-of-the-box (OOTB) EDS
section, without changing Adobe's files.

AEM analogy: Adobe's files are `/libs` and this folder is `/apps`. EDS has no
overlay resolution, so the proxy is wired in explicitly: the model is composed
at build time, and the decoration runs after the OOTB decoration at runtime.

## Files

| File | Purpose |
|---|---|
| `proxy-section.model.json` | `proxy-section` definition (OOTB definition by reference, TCS id), the TCS model extension (OOTB fields by reference, then the TCS fields) and the effective section filter. |
| `section-config.js` | Approved values: Width Type, Text width, Style → global.css classes, defaults, anchor rule, `resolveSectionConfig()`. Used by the browser and the check tool. |
| `proxy-section.js` | Runtime proxy: maps the properties to classes and adds the background image layer and the anchor id. |
| `proxy-section.css` | Presentation of the TCS properties. Uses only tokens from `styles/global.css`. |
| `upstream-baseline.json` | The Adobe revision this proxy is built on, plus the documented filter exclusions. |
| `tools/section-model-check.mjs` | Validation and upstream comparison (read-only). |
| `package.json` | Marks this folder as ES modules for Node. Not served (`.hlxignore`). |

Not served to the site (`.hlxignore`): `tools/`, `*.model.json`, `upstream-baseline.json`, `*.md`, `package.json`.

## Adobe OOTB baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15)
- `models/_section.json` last changed upstream in `b8486fccca4abf3ba2e2287631f52bebd1d3be45`

Kept byte-identical to the baseline (`npm run compare:section-model` and `verify-baseline` check this):

- `models/_section.json`: section definition, model (`name`, `style`) and filter. Its `section` model is registered exactly as Adobe ships it.
- `scripts/aem.js`: `decorateSections()` and `readBlockConfig()`, which turn section-metadata rows into section classes and data attributes.

## How it works

### Authoring model (build time)

`merge-json-cli` (the repo's existing `npm run build:json` tool) resolves a
`"..."` reference to a JSON path, and an array step selects an item by `id` or
`name`. The proxy file registers two models:

| Model | Used by | Fields |
|---|---|---|
| `section` | Sections that use Adobe's model (sections created before Proxy Section had its own model) | `{ "...": "../../../models/_section.json#/models/section" }`: Adobe's model, unchanged (Section Name, Style) |
| `proxy-section` | Proxy Section (new sections) | The OOTB fields it keeps, one reference per field in upstream order, then the TCS fields |

The `proxy-section` model starts with:

```json
{ "...": "../../../models/_section.json#/models/section/fields/name" }
```

The OOTB `style` field (Style: Highlight) is left out of the Proxy Section dialog on
request. That approved exclusion is recorded under `derivedModels` in
`../shared/upstream-manifest.json`. Without exclusions the whole list would be
referenced (`#/models/section/fields`). With per-field references, a field Adobe adds
later is not picked up silently: the build and `compare` report it as missing until it
is added here or excluded. There is no inheritance keyword; this is plain file
composition, supported by the installed tool.

Registration, in place of the OOTB references:

| File | Reference |
|---|---|
| `models/_component-models.json` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/models` |
| `models/_component-filters.json` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/filters` |
| `models/_component-definition.json` | `../blocks/tcs-proxy/proxy-section/proxy-section.model.json#/definitions` (group TCS Proxy) |
| `models/_component-filters.json` `main` filter | `proxy-section` (was `section`) |

AEM's section component reads the dialog from the section's `model` property
(`data-aue-model`, default `section`). The Proxy Section definition sets
`"model": "proxy-section"` in its template (approved in `definitionModels` in
`../shared/upstream-manifest.json`), so new sections open the TCS dialog. Sections that have
no `model` saved, or `model` = `section`, open Adobe's dialog; their saved TCS values stay
in the content and still render. The filter id stays `section` (AEM's section component
renders `data-aue-filter="section"`), so every section keeps its children.
Authors see one section component, Proxy Section (`proxy-section`), in TCS Proxy. New sections are
created with the Section Name "Proxy Section" (approved template default
`definitionTemplateDefaults` in `../shared/upstream-manifest.json`), so they show as Proxy Section in
the content tree. Sections created earlier keep AEM's default label "Section" until an
author fills in Section Name. The file name doesn't start with `_`, so the
`blocks/**/_*.json` globs can't register it a second time.

### Runtime (browser)

```
delivery pipeline / AEM author  ->  section-metadata rows
aem.js decorateSections()       ->  .section, wrappers, data-* attributes   (OOTB, unchanged)
proxy-section.js                ->  TCS classes, image layer, anchor id     (this folder)
proxy-section.css               ->  TCS presentation                        (this folder)
```

| Integration point | Change |
|---|---|
| `scripts/scripts.js` `decorateMain()` | `decorateProxySections(main)` right after `decorateSections(main)` (pages and fragments) |
| `scripts/editor-support.js` section update | `decorateProxySections(parentElement)` right after `decorateSections(parentElement)` (live editing in Universal Editor) |
| `styles/styles.css` | `@import url('../blocks/tcs-proxy/proxy-section/proxy-section.css');`, unlayered and render-blocking, so the first section is styled before it shows |
| `.eslintrc.js` `xwalk/max-cells` (build-time lint only) | `'proxy-section': 12`, the same allowance as `section`: section properties render as section-metadata rows, not block cells |

`decorateProxySections()` is idempotent (a `WeakSet` of enhanced sections). It
adds no event listeners. Its only observer is a one-time IntersectionObserver
that lazy-loads a decorative background image.

## Property mapping

### Adobe OOTB properties (from `models/_section.json`, unchanged)

| Field | Label | Adobe `section` dialog | Proxy Section dialog | Rendering |
|---|---|---|---|---|
| `name` | Section Name | yes | yes (new sections default to "Proxy Section") | Content tree label only |
| `style` | Style (Highlight) | yes | no: approved exclusion | Section class `.highlight` (global.css) |

### TCS properties (from `proxy-section.model.json`, Proxy Section dialog only)

| Field | Label | Data attribute | Result |
|---|---|---|---|
| `sectionStyle` | Style (first TCS field, right after Section Name) | `data-sectionstyle` | Default (blank) applies no colour: no class, transparent background. Grey: `.bg-grey.theme-light.light` (Grey 050 band, light roles). Dark: `.bg-dark.dark` (Blue 950 band, light text, links and buttons). Colours, roles and band spacing all come from global.css. |
| `sectionWidth` | Width Type | `data-sectionwidth`, else `data-contentwidth` (saved before the rename) | `.full-width` (default) / `.fixed-width`; layout in global.css |
| `textWidth` | Text width | `data-textwidth` | `.text-width-right-space`: from 75rem the default content takes the left half of the row; blocks keep their width. Default `text-width-default` adds no class. |
| `roundedEdge` | Rounded Edge | `data-roundededge` | `.rounded-edge`, `--section-border-radius` |
| `backgroundImage` | Background Image | `data-backgroundimage` (URL) | `.has-background-image > .section-background` |
| `backgroundImageDescription` | Image alt text | `data-backgroundimagedescription` | Empty: decorative CSS background, `aria-hidden`. Filled: `<picture>` with that alt text. |
| `id` | Anchor name | `id` (published) / `data-id` (editor) | Section `id`: rule `^#?[a-z0-9][a-z0-9-]*$`, kept as typed without the optional `#`, unique, `scroll-margin-top` |

Notes:

- **Style (replaced Style Mode and Background Color, 2026-12-31):** one dropdown,
  as in the requirements: Default, Grey, Dark. Navy (`bg-navy-color`) and Dark
  Green (`bg-dark-green`) are not added yet (no approved colour token); a saved
  value that isn't approved falls back to Default with a console warning.
- **Default means no colour (2027-01-01, as in the requirements):** blank or never
  saved, the section gets no class. Values saved with the former Style Mode /
  Background Color fields are ignored, so a section saved as Dark Mode or Light grey
  shows no colour until an author picks Grey or Dark.
- **Image Overlay and Image Focal Point removed (2026-12-31, on request):** every
  background image is cropped around its centre. The theme overlay
  (`--color-surface-image-overlay`, class `.has-background-overlay`) applies only with
  Style Grey or Dark (2027-01-01, on request); with Default the image shows as is, so
  the author must check the text contrast over it (WCAG 1.4.3). Values saved earlier
  (`backgroundOverlay`, `backgroundPosition`) stay in the content and are ignored.
- **Default inherits:** no class, so the section shows the page background, and a
  fragment section inside a Dark section stays dark.
- **Highlight:** OOTB behaviour, unchanged: Default doesn't paint over the
  `highlight` style. Proxy Section has no Highlight field, so this matters only for
  sections on Adobe's dialog.
- **Width Type (renamed from Content Width, 2026-12-31):** the property is now
  `sectionWidth` and the default is Full Width. Sections saved earlier keep their
  `contentWidth` value, which `resolveSectionConfig()` still reads (`readValue()`),
  so they render as before. Their dialog shows Full Width until an author saves a
  value. A section with no width saved at all is now Full Width (was Fixed Width).
- **Text width:** only default content (`.default-content-wrapper`) narrows; it has
  no effect in a Columns Container, whose content is inside its block.
- **Image alt text:** the property keeps the name `backgroundImageDescription`. A name
  ending in `Alt` is collapsed into `backgroundImage` by the Universal Editor rules.
- **Anchor name:** the field is named `id` because the EDS delivery pipeline
  turns a section-metadata `id` into the section id on published pages.

### Colour roles (Figma TCS Design System V2, "Color roles")

| Style | Global classes | Background | Image overlay |
|---|---|---|---|
| Default (blank) | none | no colour (transparent) | none: the image shows as is |
| Grey (`bg-grey`) | `.theme-light.light` | `--color-background-alt` = Grey 050 | 80% white |
| Dark (`bg-dark`) | `.dark` | `--color-background-alt` = Blue 950 | 80% dark grey |

Overlay: `--color-surface-image-overlay` (Figma "Surface/Hero image overlay"), class
`.has-background-overlay`, set only with a Style colour.

## Validation

`npm run check:section-model` runs automatically after `npm run build:json` and
fails the build when any of these break:

- OOTB fields are composed by reference, and every one is present, unchanged
  and in order, in the generated `component-models.json`.
- TCS field names are unique and never reuse an OOTB name (no silent overrides).
- Component types are supported, select defaults are among their options,
  booleans default to booleans, and conditions only reference existing fields.
- Model options, defaults, labels and the anchor rule match `section-config.js`.
- Model Style options, default and labels match `SECTION_STYLES`, and every class a Style
  value sets is styled in `styles/global.css`.
- Registration: the proxy model, definition and filter are registered and the OOTB ones
  are not. There's exactly one section model and filter, and one `proxy-section`
  definition, which equals the OOTB definition except for its id, menu title and the
  approved template default `name`.
- The effective filter equals the OOTB filter with the OOTB ids replaced by their TCS
  proxies (`ootbReplacements` in `../shared/component-governance.json`), minus the
  documented exclusions. Every filtered component has a definition.

## Upgrade procedure (adopting a newer Adobe boilerplate)

1. **Baseline:** read `upstream-baseline.json`. Run
   `node blocks/tcs-proxy/proxy-section/tools/section-model-check.mjs verify-baseline`
   to confirm the local OOTB files still match it.
2. **Compare:** `npm run compare:section-model -- --ref <new sha or main> --out section-upgrade.md`.
   It reports added, removed and changed fields (per property, including
   defaults and options), order, definition, filter and schema changes, plus
   changes to `decorateSections()`, `readBlockConfig()`, `toClassName()` and
   `toCamelCase()` in `aem.js`. It exits with code 2 when a decision is needed.
   It never modifies the models.
3. **Decide:** for each reported conflict:
   - An upstream field with a TCS field's name: rename or retire the TCS field.
     Existing content stores the old name, so plan a content migration.
   - A new filter component: add it to the proxy filter, or list it under
     `filterExclusions` with a reason.
   - A changed default, option or runtime function: re-test the affected TCS
     CSS and JS.
4. **Adopt:** replace `models/_section.json` (and `scripts/aem.js` if part of
   the upgrade) with the upstream files, byte for byte. Never edit them locally.
5. **Apply:** adjust only TCS files (`proxy-section.model.json`,
   `section-config.js`, JS, CSS) to resolve the decisions.
6. **Build and validate:** `npm run build:json` (runs the validation), then `npm run lint`.
7. **Regression test:** run the scenarios below on the local preview.
8. **Record:** update `ref`, `refDate`, `sectionModelLastChangedIn` and
   `adoptedOn` in `upstream-baseline.json`, and the baseline section above.
9. **Review:** present the comparison report and the diff for approval.

New compatible Adobe fields need no TCS change: the reference picks them up on
the next build, and the validation confirms they're present.

## Regression scenarios

- Style Default, Grey and Dark, with Fixed Width and Full Width; a section saved with the former Style Mode / Background Color (no colour).
- Rounded Edge on and off, with and without a background image.
- Background image, decorative and meaningful, in each Style (overlay with Grey and Dark only, none with Default; the image is centred).
- Width Type: a section saved with `contentWidth` (old), one saved with `sectionWidth`, and one with neither (Full Width).
- Text width With Right Space below and above 75rem, with default content and a block in the section.
- Anchor name: direct URL, in-page link, keyboard (Tab after following the link), a leading `#` or digit, a duplicate, and invalid input.
- A section with no TCS properties, and the OOTB Highlight style.
- At 375, 768, 1024, 1440, 1920 and 2560px, plus 200% zoom.
