# TCS Proxy: Proxy Text

**Proxy Text** is a standalone TCS block in the TCS Proxy group
(`core/franklin/components/block/v1/block`, block `proxy-text`, key-value) with one
rich-text field, edited in the Universal Editor properties panel, and the Style options of the Proxy
text spreadsheet. It replaces Adobe's Text in the add menu and does not reference Adobe's
file (`models/_text.json`).

Why a block: Adobe's text resource (`core/franklin/components/text/v1/text`) renders only
the rich text, so Style options and Additional properties would never reach the page.
The replacement is recorded with its reason in `replacedByBlocks` of
`../shared/upstream-manifest.json`.

## Files

| File | Purpose |
|---|---|
| `proxy-text.model.json` | The `proxy-text` definition (block resource type and template), the `proxy-text` model and the `proxy-text` filter (rich-text toolbar), all TCS-owned. Its only reference is the shared Additional properties tab. |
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
| Style | Text Colour | `textColor` | blank (Default), `black`, `grey-600`, `white`, `grey-200`: whole-block class `text-color-*` |
| Style | Alignment | `textAlignment` | blank (Left), `center`, `right`: block class `text-align-*` |
| Additional properties | shared | `models/_additional-properties.json` | block classes |

The RTE also provides text colour and paragraph alignment controls. These apply to
selected text or paragraphs, respectively; the Style tab's Text Colour and Alignment
remain whole-block settings. Selected words can also use colour links (below), which
provide the project's named colour choices. White and Grey 200 are intended for dark
backgrounds; authors must maintain sufficient contrast.

## Editing in Universal Editor: one item, text in the panel

Universal Editor lists every on-page editable field as its own item in the content tree
(a "Text" item under Proxy Text), and a click on the words selects that item instead of
the block. So `proxy-text.js` removes the on-page editing instrumentation
(`data-aue-*`, `data-richtext-*`) from the rich-text cell in the editor; the block keeps
its own. Proxy Text is one item in the content tree, a click anywhere on it selects the
block, and the text is edited in the properties panel (Content tab, field Text), with
the Style tab next to it. The text can't be typed directly on the page.

## Colour for selected words (colour links)

Select the words in the Text field, choose Link and enter `#black`, `#grey-600`,
`#white` or `#grey-200` (or this page's URL with that fragment). Published rich text
keeps no colour styles or classes, but it keeps links. On the page `proxy-text.js`
replaces those links with `span.proxy-text-color-*` (not links for keyboard or
screen-reader users); in the editor they stay links, coloured by their address in
`proxy-text.css`, with no class added. Other links and `#anchor-*` links are untouched.
Spans saved by the earlier toolbar Text Colour menu keep their colour.

## Rich-text toolbar (filter `proxy-text`)

Format: bold, italic, underline, strikethrough, inline code, text colour. Alignment:
left, center, right. Blocks: paragraph, H1-H6. Lists: bullet, ordered. Indent, outdent.
Insert: link, unlink, image, special characters. Superscript, subscript. Editor:
remove formatting, clean up unsupported tags, paste as text.
Governance lists `proxy-text` as a container with no children: its filter only sets the toolbar.

RTE text colour and alignment use inline formatting within the rich-text value. Verify
their saved and published appearance in Universal Editor and page preview; use the
named colour links and Style tab settings when whole-block styles are needed. The RTE
colour picker is not limited to the named TCS colour options, so authors must also
check text contrast.

## Existing default-content texts

Texts authored with Adobe's Text keep rendering as default content
(`data-richtext-model="text"`), edited inline as before.

## Adobe's Text (replaced, still tracked)

- Adobe's `models/_text.json` is not registered: its `text` definition is never offered,
  and Adobe ships no Text model.
- It stays byte-identical to Adobe's at the baseline ref recorded in
  `../shared/upstream-manifest.json` (sha256, checked on every build), so
  `npm run compare:proxy-models` still reports when Adobe changes Text. Such changes are
  not picked up by this block automatically; decide during the upgrade review.

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/models`.

Authors insert it as **Proxy Text** (`proxy-text`, group TCS Proxy): `models/_component-definition.json`
references `../blocks/tcs-proxy/proxy-text/proxy-text.model.json#/definitions`, and
`models/_component-filters.json` its `#/filters`. Adobe's `text` definition is not
registered. The section and columns filters offer `proxy-text` (see `../shared/README.md`,
Component governance). `scripts/scripts.js` maps the block to this folder in `BLOCK_PATHS`.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) checks that this block file
references no Adobe file, defines exactly the `proxy-text` block with its own model and a
valid field schema, is registered once and matches the generated files, and that Adobe's
Text is unchanged and not registered. See `../shared/README.md` ("Standalone TCS blocks").
