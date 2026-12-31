# TCS Proxy: Proxy Button

**Proxy Button** is a standalone TCS block in the TCS Proxy group: a key-value EDS block
(`core/franklin/components/block/v1/block`, block `proxy-button`) that replaces Adobe's
Button in the add menu and does not reference Adobe's file (`models/_button.json`). It provides button, icon and text-link
views; primary, secondary and tertiary styles; icons; alignment; new-window and modal
behaviour; text decoration; and the standard Additional properties.

Why a block: Adobe's button resource (`core/franklin/components/button/v1/button`)
renders only the link, text, title and `<strong>`/`<em>`, so none of the TCS fields
would reach the page. The replacement is recorded with its reason in `replacedByBlocks`
of `../shared/upstream-manifest.json`.

## Files

| File | Purpose |
|---|---|
| `proxy-button.model.json` | The `proxy-button` definition (block resource type and template) and the `proxy-button` model, all TCS-owned. Its only reference is the shared Additional properties tab. |
| `proxy-button.js` | Reads the key-value rows and builds `p.button-wrapper > a` with the label, icon, new-window and modal behaviour. |
| `proxy-button.css` | Scoped styles for the views, alignment and text decoration. |
| `proxy-button-config.js` | Pure setting defaults, option normalisation, classes and icons. |

## Fields (model `proxy-button`)

| Field | Property | Notes |
|---|---|---|
| Link, Text, Title | `link`, `linkText`, `linkTitle` | TCS fields with the same names and types as Adobe's button fields. |
| Button Type | `linkTarget` | `default` / `newWindow` / `modal`. The spreadsheet's `linkType` (and `buttonType`) are read as aliases; `linkType` itself is Adobe's strong/em field and `buttonType` fails `xwalk/no-orphan-collapsible-fields`. |
| Style tab: View, Style, Icon, Alignment, Text Decoration | `linkView`, `linkStyle`, `linkIcon`, `linkAlignment`, `textDecoration` | Style is hidden for the Link view; Icon is shown only for the Icon view. |
| Additional properties | shared | `models/_additional-properties.json`. |

Dialog tabs as in the spreadsheet: Content (Link, Text, Title, Button Type), Style, Additional
properties.

## Existing default-content buttons

Adobe's `button` model stays registered exactly as Adobe ships it (`keptModels` in the
manifest; `models/_component-models.json` references `./_button.json#/models`), so
buttons already authored as default content keep their dialog. Buttons authored with
it keep rendering as `<p><strong|em><a>`; `decorateButtons()` in `scripts/scripts.js`
turns them into `p.button-wrapper > a.button.primary|secondary|accent`.

## Adobe's Button (replaced, still tracked)

- Adobe's `button` definition is not registered and never offered.
- `models/_button.json` stays byte-identical to Adobe's at the baseline ref recorded in
  `../shared/upstream-manifest.json` (sha256, checked on every build), so
  `npm run compare:proxy-models` still reports when Adobe changes Button. Such changes are
  not picked up by this block automatically; decide during the upgrade review.

## Registration

`models/_component-models.json` references `./_button.json#/models` (Adobe's model, for
existing buttons) and then `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/models`,
so the generated model order is unchanged.

Authors insert it as **Proxy Button** (`proxy-button`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/definitions`.
Adobe's `button` definition is not registered.
The section and columns filters offer `proxy-button` (see `../shared/README.md`, Component governance).
`scripts/scripts.js` maps the block to this folder in `BLOCK_PATHS`.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) checks that this block file
references no Adobe file, defines exactly the `proxy-button` block with its own model and
a valid field schema, is registered once and matches the generated files, and that Adobe's
Button is unchanged, its definition not registered and its model registered exactly as
shipped. See `../shared/README.md` ("Standalone TCS blocks").
