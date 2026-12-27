# TCS proxy: Text

Proxy for Adobe's Text (`models/_text.json`), a **default content component**
(`core/franklin/components/text/v1/text`) edited inline as rich text, not an EDS block.

## Files

| File | Purpose |
|---|---|
| `proxy-text.model.json` | `proxy-text` definition (Adobe's `text` definition, TCS id), and Adobe's `models` passed through unchanged (today an empty list). |

No JavaScript or CSS. Typography comes from `styles/global.css`.

## Preserved Adobe behaviour

- Adobe ships **no properties model** for Text (`"models": []`). The definition has no
  `template.model`. Authors edit the text inline in Universal Editor
  (`data-richtext-model="text"` on the rendered element).
- The stored rich text (paragraphs, lists, links, bold and italic) renders as Adobe's
  semantic HTML. Nothing adds wrappers.
- If Adobe ships a `text` model later, it flows through this proxy unchanged and the
  comparison report flags it for review.

## TCS extensions

None yet. Ready for approved properties such as typography variant, alignment or
theme-aware style. Add a model after the reference:
`{ "id": "text", "fields": [ ... ] }`. Add `"text"` to `modelIds` and the field names
to `tcsExtensions` in the manifest. Then check in Universal Editor that the properties
panel shows it (AEM already emits `data-richtext-model="text"`). Don't add rich-text
features the editor doesn't support.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Text** (`proxy-text`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/definitions`. That is
Adobe's `text` definition by reference with only the id and menu title changed, so it creates the same
resource type and template as before. Adobe's `text` definition is no longer registered.
The section filter offers `proxy-text` (see `../shared/README.md`, Component governance).

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
