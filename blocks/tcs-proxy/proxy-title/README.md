# TCS proxy: Title

Proxy for Adobe's Title (`models/_title.json`), a **default content component**
(`core/franklin/components/title/v1/title`), not an EDS block.

## Files

| File | Purpose |
|---|---|
| `proxy-title.model.json` | `proxy-title` definition (Adobe's `title` definition, TCS id) and the effective `title` model: Adobe's fields by reference. Approved TCS fields go after the reference. |

No JavaScript or CSS. Heading styles come from `styles/global.css`.

## Preserved Adobe behaviour

| Field | Type | Stored as | Notes |
|---|---|---|---|
| Title | `text` | `title` | heading text |
| Title Type | `select` | `titleType` | `h1`–`h6`; no default, and AEM renders `h1` when empty |

Rendering, unchanged: AEM writes a real `<h1>`–`<h6>` with an id from the text. No
project decoration, and heading semantics are never changed for styling.

## TCS extensions

None yet. Ready for approved properties such as alignment, typography variation,
theme-aware colour or responsive size. Keep them visual only (classes). Never change the
heading level or replace headings with `div`s.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-title/proxy-title.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Title** (`proxy-title`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-title/proxy-title.model.json#/definitions`. That is
Adobe's `title` definition by reference with only the id and menu title changed, so it creates the same
resource type and template as before. Adobe's `title` definition is no longer registered.
The section filter offers `proxy-title` (see `../shared/README.md`, Component governance). The model id
stays `title`, so authored content keeps its model.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
