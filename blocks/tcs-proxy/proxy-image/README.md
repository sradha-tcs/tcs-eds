# TCS proxy: Image

Proxy for Adobe's Image (`models/_image.json`), a **default content component**
(`core/franklin/components/image/v1/image`), not an EDS block.

## Files

| File | Purpose |
|---|---|
| `proxy-image.model.json` | `proxy-image` definition (Adobe's `image` definition, TCS id) and the effective `image` model: Adobe's fields by reference. Approved TCS fields go after the reference. |

No JavaScript or CSS. Image optimisation and responsive renditions stay with Edge
Delivery and AEM, and nothing here duplicates them.

## Preserved Adobe behaviour

| Field | Type | Stored as | Notes |
|---|---|---|---|
| Image | `reference` (single) | `image` | DAM asset picker |
| Alt Text | `text` | `imageAlt` | rendered as `alt` |

Rendering, unchanged: AEM writes a `<picture>` with the Edge Delivery optimized
sources. No project decoration.

## TCS extensions

None yet. Ready for approved properties such as aspect ratio, alignment, focal point,
object-fit or presentation styles. Prefer CSS classes. Don't add a second optimisation
pipeline; use `createOptimizedPicture()` from `scripts/aem.js` if markup must be rebuilt.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-image/proxy-image.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Image** (`proxy-image`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-image/proxy-image.model.json#/definitions`. That is
Adobe's `image` definition by reference with only the id and menu title changed, so it creates the same
resource type and template as before. Adobe's `image` definition is no longer registered.
The section filter offers `proxy-image` (see `../shared/README.md`, Component governance). The model id
stays `image`, so authored content keeps its model.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
