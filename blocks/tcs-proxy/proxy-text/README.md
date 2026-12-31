# TCS proxy: Text

Proxy for Adobe's Text (`models/_text.json`). Authors insert **Proxy Text**, an EDS block
(`core/franklin/components/block/v1/block`, block `proxy-text`) with one rich-text field,
edited in place in Universal Editor, and the Style options of the Proxy text spreadsheet.

Why a block: Adobe's text resource (`core/franklin/components/text/v1/text`) renders only
the rich text, so Style options and Additional properties would never reach the page.
The block definition is an approved exception, recorded with its reason in
`definitionBlocks` of `../shared/upstream-manifest.json`. Adobe ships no Text model, so
the block opens the TCS model `proxy-text`.

## Files

| File | Purpose |
|---|---|
| `proxy-text.model.json` | `proxy-text` definition (Adobe's `text` by reference, with the approved block resource type and template), Adobe's `models` passed through (empty), the `proxy-text` model and the `proxy-text` filter (rich-text toolbar). |
| `proxy-text.js` | Reads the key-value settings, marks the rich-text cell, sets the toolbar filter on it in the editor if missing, turns colour links into coloured words and runs Enable Text Animation. |
| `proxy-text.css` | Maximum width, Text Style, Text Colour, Alignment, colour links and the word animation. |
| `proxy-text-config.js` | Pure settings normalisation, colour-link parsing, word splitting and animation delays (unit tested). |

## Fields (model `proxy-text`)

| Tab | Field | Property | Rendered as |
|---|---|---|---|
| Content | Text | `text` (richtext) | the block's only cell |
| Style | Enable Text Animation | `textAnimation` (boolean) | reveals text word by word |
| Style | Maximum width | `maxTextContentWidth` | blank (Full width) or `space-right-block-25` (Right Space: 30% on the right) |
| Style | Text Style | `textStyle` | blank (Default), `display-1..3`, `body-1..3`, `label-1`: block class `text-*` (paragraphs and lists; Figma's Text Section is Display 3) |
| Style | Text Colour | `textColor` | blank (Default), `black`, `grey-600`, `white`, `grey-200`: block class `text-color-*` |
| Style | Alignment | `textAlignment` | blank (Left), `center`, `right`: block class `text-align-*` |
| Additional properties | shared | `models/_additional-properties.json` | block classes |

The spreadsheet lists the font types (Display, Body, Label), text colours and alignment in
the rich-text toolbar. Published pages keep no per-paragraph fonts, colour styles or
alignment, so they are whole-block settings here (and colour links for selected words).

## Colour for selected words (colour links)

Published pages keep no colour styles in rich text (the toolbar's text colour would show
only in the editor), but they keep links. So authors select the words and add a link to
`#black`, `#grey-600`, `#white` or `#grey-200` (or this page's URL with that fragment).
On the page `proxy-text.js` replaces the link with `span.proxy-text-color-*` (not a link
for keyboard or screen-reader users) and keeps bold or italic, also for a lone link that
`decorateButtons()` turned into a button. In the editor the link stays, coloured and not
underlined, so authors can edit or remove it. Other links and `#anchor-*` links are untouched.
White and Grey 200 are for dark backgrounds only (contrast).


## Rich-text toolbar (filter `proxy-text`)

Format: bold, italic, underline, strikethrough, inline code. Blocks: paragraph, H1-H6.
Lists: bullet, ordered. Indent, outdent. Insert: link, unlink, image, special characters.
Superscript, subscript. Editor: remove formatting, clean up unsupported tags, paste as text.
Governance lists `proxy-text` as a container with no children: its filter only sets the toolbar.

## Existing default-content texts

Texts authored with Adobe's Text keep rendering as default content
(`data-richtext-model="text"`), edited inline as before.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Authors insert it as **Proxy Text** (`proxy-text`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/definitions`, and
`models/_component-filters.json` its `#/filters`. Adobe's `text` definition is no longer
registered. The section and columns filters offer `proxy-text` (see `../shared/README.md`,
Component governance). `scripts/scripts.js` maps the block to this folder in `BLOCK_PATHS`.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
