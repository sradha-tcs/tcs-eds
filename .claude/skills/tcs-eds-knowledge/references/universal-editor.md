# Universal Editor development

Rules: coding standards `references/universal-editor.md` (UE-01 to UE-11): the rule set.
This file is the working map of this repository's authoring configuration. Verified
2026-12-27 at `635bf3c`.

## 1. From author to pixels

```
Author configuration     Universal Editor dialog (model fields), add menu (definitions), allowed children (filters)
        │  save
Persisted property       AEM node /content/tcs-eds/<page>/jcr:content/root/<section>/<item>
                         (sling:resourceType, field values, aueComponentId = definition id, modelFields list,
                          template keys such as model and name)
        │  AEM renders (bin/franklin.delivery)
EDS content              block: <div class="<name> <classes…>"> rows/cells
                         section: properties → section-metadata rows (style → class; others → data-*)
                         page: <head> meta from page-metadata
        │  scripts/scripts.js decorateMain + loadBlock
Component decoration     decorateSections → decorateProxySections → buildColumnsSections → decorateBlocks → decorateButtons → block decorate()
        │
Rendered HTML/CSS        classes styled by styles/global.css, block-options.css, proxy-section.css, block CSS
```

Verified examples from the author content (read-only, 2026-12-27):
- The home section `section_0` stores `contentWidth: "fixed-width"`, `styleMode: "light"`,
  `backgroundColorLight: "light-panel"`, … and `modelFields: ["name@text", "style@multiselect", …]`.
- A section inserted through the Proxy Section definition also stores
  `aueComponentId: "proxy-section"`, `name: "Proxy Section"` and `model` (the template
  model at the time it was inserted).
- AEM's section component renders `data-aue-model="${section.model}"`, read from the
  `section.html` HTL template of `core/franklin/components/section/v1/section`. So the
  stored `model` value chooses the dialog. Sections without one get `section`.

## 2. Files

| File | Holds | Edit? |
|---|---|---|
| `blocks/tcs-*/<name>/_<name>.json` | block definitions, models, filters | yes |
| `blocks/tcs-proxy/proxy-*/proxy-*.model.json` | proxies of Adobe's default-content, section and page models | yes, with the manifest (`proxy-overlays.md`) |
| `models/_additional-properties.json` | shared Additional properties tab (11 `classes_*` fields) | yes, team-wide impact |
| `models/_component-{models,definition,filters}.json` | registration (references, globs, `main` filter, groups) | only for registration changes |
| `models/_{button,image,page,section,text,title}.json` | Adobe | **never** |
| `component-*.json` | generated | **never** by hand; `npm run build:json` |
| `blocks/tcs-proxy/shared/component-governance.json` | insert allowlist | with approval (`component-governance.md`) |
| `xwalk.json` | `multi-field.enabled: true` | rarely |
| `blocks/tcs-content/form/models/**`, `components/*/_*.json` | AEM Forms field models (vendored; only the 11 the site uses; Date Input with the site's Date type) and the three site components | vendored: only `// site change` edits; site components: yes |
| `scripts/form-editor-support.js` / `.css` | Universal Editor support for forms (vendored + site changes: off-page render and swap, `instrumentFormsIn`, `healForms`, `renderAgain`); loaded by `scripts/editor-support.js`, which leaves form updates (`data-aue-model="form"`) to it | only marked site changes (`blocks/tcs-content/form/README.md`) |

## 3. Field types used and supported

The validator's `SUPPORTED_COMPONENTS` in `model-validator.js` lists:
`aem-content`, `aem-content-fragment`, `aem-experience-fragment`, `aem-tag`, `boolean`,
`checkbox-group`, `container`, `date-time`, `multiselect`, `number`, `radio-group`,
`reference`, `richtext`, `select`, `tab`, `text`, `textarea`.

The allowed field keys are: `component`, `name`, `label`, `description`, `valueType`,
`value`, `multi`, `required`, `readOnly`, `hidden`, `condition`, `validation`, `options`,
`placeholder`, `rootPath`, `collapsible`, `fields`, `maxSize`, `emptyOption`.

**Field-name suffixes are reserved** (`eslint-plugin-xwalk`, `max-cells` and
`no-orphan-collapsible-fields`): a name ending in `Text`, `Title`, `Type`, `Alt` or
`MimeType` is collapsed into the field without the suffix (`linkText` into `link`,
`imageAlt` into `image`). If no such base field exists, `npm run lint` fails with "Avoid
using orphan collapsible field names". So name a stand-alone text field `badgeLabel`,
not `badgeText`, unless a `badge` field exists. Verified in the knowledge-base validation,
scenario 4 (`../VALIDATION-REPORT.md`). This is also why Proxy Section uses
`backgroundImageDescription`, not `backgroundImageAlt`, for its separate text cell.

**On branch `feature/forms` the orphan rule is off** (`.eslintrc.js`,
`'xwalk/no-orphan-collapsible-fields': 'off'`). Adobe's AEM Forms models need these names
(`hideTitle`: 11 hits, all in forms models, checked 2027-01-01 after the removal of 14
forms components), and the rule has no per-model option. `npm run lint` no longer
catches an orphan name in a site model, so check new field names by hand, or run
`npx eslint --rule '{"xwalk/no-orphan-collapsible-fields":"error"}' component-models.json`
and confirm every hit is a forms model.

| Need | Control | Example in repo |
|---|---|---|
| Dropdown | `select` + `options[{name,value}]` + `value` default | `contentWidth`, `styleMode`, `backgroundPosition` (proxy-section) |
| Toggle | `boolean`, default `true`/`false` | `roundedEdge`, `backgroundOverlay`, `classes_hide-block` |
| Image picker | `reference` (`multi: false`) + `<name>Alt`/description text | `backgroundImage` + `backgroundImageDescription`; Adobe `image` + `imageAlt` |
| Page/link picker | `aem-content` | fragment `reference`, button `link` |
| Rich text | `richtext` (inline in UE) | Adobe Text (no dialog) |
| Multi choice | `multiselect` | Adobe section `style` |
| Tabs | `tab` (field with `component: "tab"`) | fragment: Content, Additional properties |
| Default | `value` (must be one of the options). Validated only in the proxy models (`model-validator.js`). In a block `_<name>.json` an invalid default passes both `npm run build:json` and `npm run lint` (validation scenario 4), so check it in review | every TCS select |
| Validation | `validation.regExp` + `customErrorMsg` | `id` (Anchor Name) `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` |
| Show/hide | `condition` (JsonLogic over other fields; validated) | `backgroundColorLight` shown when `styleMode !== "dark"` |

**Dependent dropdowns:** Universal Editor can't change one dropdown's options from
another. The supported approach (used by Proxy Section) is one field per case, each shown
by a `condition`, with the runtime ignoring the inactive field
(`section-config.js` `BACKGROUND_COLORS`). A Universal Editor extension would be the
alternative. None exists in this repo, so it would need an architecture decision.

## 4. Definitions, filters and allowed children

- **Block definition:** `resourceType: "core/franklin/components/block/v1/block"`, with
  `template.name` (block name) and `template.model` (model id). Container blocks add
  `template.filter`.
- **Filters** list definition ids per container id. Today: `main` → `proxy-section`;
  `section` → `proxy-text`, `proxy-image`, `proxy-button`, `proxy-title`, `fragment`.
- **Every filter must match `component-governance.json`,** or the build fails.
- **Nested containers:** none exist. A new container must:
  - define its filter and an item definition (`UE-05`);
  - add a `containers` entry with `definition`;
  - not allow itself or sections.

## 5. Section, page and nested authoring

- **Section:** `section-development.md`. There are two models: `proxy-section` for new
  sections and Adobe's `section` for older ones.
- **Page:** model `page-metadata` (`proxy-page`): Title, Description, Keywords. It shows
  when the page itself is selected. It is not insertable (`pageLevelModels`).
- **Nested components:** default content inside sections. Blocks with item models don't
  exist yet.

## 6. Validate an authoring change

1. `npm run build:json`: both validators must report all checks passed.
2. `npm run lint`: includes `plugin:xwalk` (`max-cells` 4; 12 for `section` and
   `proxy-section`).
3. Commit the sources and the regenerated `component-*.json` together. The pre-commit hook
   rebuilds only for staged `_*.json` files, not for `*.model.json` (R-07).
4. Universal Editor on the branch (`?ref=<branch>`), after the user approves a push:
   - the add menu offers the component where expected;
   - every field edits and re-renders without a reload;
   - defaults apply;
   - existing content still opens and renders.
