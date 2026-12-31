# TCS proxy: Button

Proxy for Adobe's Button (`models/_button.json`), a **default content component**
(`core/franklin/components/button/v1/button`), not an EDS block.

Proxy Button is the authoring and runtime replacement for the earlier CTA Button:
button, icon and text-link views; primary, secondary and tertiary styles; icons;
alignment; new-window and modal behavior; text-decoration; and standard additional
properties.

## Files

| File | Purpose |
|---|---|
| `proxy-button.model.json` | `proxy-button` definition (Adobe's `button` definition, TCS id) and the effective `button` model: Adobe's fields by reference, plus approved TCS fields. |
| `proxy-button.js` | Block decoration for the Proxy Button view, icon and modal behavior. |
| `proxy-button.css` | Scoped styles for views, alignment and text decoration. |
| `proxy-button-config.js` | Pure setting defaults and option normalization. |

No JavaScript or CSS: Button needs no runtime behaviour beyond Adobe's.

## Preserved Adobe behaviour

| Field | Type | Stored as | Notes |
|---|---|---|---|
| Link | `aem-content` | `link` | href |
| Text | `text` | `linkText` | link text |
| Title | `text` | `linkTitle` | `title` attribute |
| Type | `select` | `linkType` | `""` (default) / `primary` / `secondary`; no default value |

Rendering, unchanged:
- AEM writes `<p><a>`, with `primary` wrapped in `<strong>` and `secondary` in `<em>`.
- `decorateButtons()` in `scripts/scripts.js` (Adobe's, unchanged) turns these into
  `p.button-wrapper > a.button.primary|secondary|accent` and sets `title` when it is missing.
- `styles/global.css` styles the buttons and their hover, active and focus-visible states.

## TCS extensions

None yet. Ready for approved properties such as style variation, size, icon and icon
position, or theme appearance. Add them after the reference and list them in the
manifest. Prefer classes that `styles/global.css` already themes. Add
`proxy-button.js` only if `decorateButtons()` can't express the property.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Button** (`proxy-button`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-button/proxy-button.model.json#/definitions`. That is
Adobe's `button` definition by reference with only the id and menu title changed, so it creates the same
resource type and template as before. Adobe's `button` definition is no longer registered.
The section filter offers `proxy-button` (see `../shared/README.md`, Component governance). The model id
stays `button`, so authored content keeps its model.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
