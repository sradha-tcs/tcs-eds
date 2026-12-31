# TCS proxy: Button

Proxy for Adobe's Button (`models/_button.json`). Authors insert **Proxy Button**, a
key-value EDS block (`core/franklin/components/block/v1/block`, block `proxy-button`)
that replaces Adobe's Button in the add menu. It provides button, icon and text-link
views; primary, secondary and tertiary styles; icons; alignment; new-window and modal
behaviour; text decoration; and the standard Additional properties.

Why a block: Adobe's button resource (`core/franklin/components/button/v1/button`)
renders only the link, text, title and `<strong>`/`<em>`, so none of the TCS fields
would reach the page. The block definition is an approved exception, recorded with its
reason in `definitionBlocks` of `../shared/upstream-manifest.json`; the validator allows
only the resource type and template to differ from Adobe's definition.

## Files

| File | Purpose |
|---|---|
| `proxy-button.model.json` | `proxy-button` definition (Adobe's `button` by reference, with the approved block resource type and template), Adobe's `button` model unchanged, and the derived `proxy-button` model. |
| `proxy-button.js` | Reads the key-value rows and builds `p.button-wrapper > a` with the label, icon, new-window and modal behaviour. |
| `proxy-button.css` | Scoped styles for the views, alignment and text decoration. |
| `proxy-button-config.js` | Pure setting defaults, option normalisation, classes and icons. |

## Fields (model `proxy-button`)

| Field | Property | Notes |
|---|---|---|
| Link, Text, Title | `link`, `linkText`, `linkTitle` | Adobe's fields by reference. |
| Button Type | `linkTarget` | `default` / `newWindow` / `modal`. The spreadsheet's `linkType` (and `buttonType`) are read as aliases; `linkType` itself is Adobe's strong/em field and `buttonType` fails `xwalk/no-orphan-collapsible-fields`. |
| Style tab: View, Style, Icon, Alignment, Text Decoration | `linkView`, `linkStyle`, `linkIcon`, `linkAlignment`, `textDecoration` | Style is hidden for the Link view; Icon is shown only for the Icon view. |
| Additional properties | shared | `models/_additional-properties.json`. |

Dialog tabs as in the spreadsheet: Content (Link, Text, Title, Button Type), Style, Additional
properties. The validator lets a tab come before Adobe's fields: tabs store nothing.

## Existing default-content buttons

Adobe's `button` model stays registered exactly as Adobe ships it. Buttons authored with
it keep rendering as `<p><strong|em><a>`; `decorateButtons()` in `scripts/scripts.js`
turns them into `p.button-wrapper > a.button.primary|secondary|accent`.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Button** (`proxy-button`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/definitions`. That is
Adobe's `button` definition by reference with the id, menu title, block resource type and template
changed (approved in `definitionBlocks`). Adobe's `button` definition is no longer registered.
The section and columns filters offer `proxy-button` (see `../shared/README.md`, Component governance).
`scripts/scripts.js` maps the block to this folder in `BLOCK_PATHS`.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
