# TCS proxy: Title

Proxy for Adobe's Title (`models/_title.json`), a **default content component**
(`core/franklin/components/title/v1/title`), not an EDS block.

## Files

| File | Purpose |
|---|---|
| `proxy-title.model.json` | Effective `title` model: Adobe's fields by reference. Approved TCS fields go after the reference. |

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
in place of Adobe's file (same position, so the generated file order is unchanged). The model id
stays `title`, so authored content keeps its model.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
