# TCS Proxy: Proxy Text

**Proxy Text** is a standalone TCS block in the TCS Proxy group
(`core/franklin/components/block/v1/block`, block `proxy-text`, key-value) with one
rich-text field, edited on the page (with an on-page toolbar for the style of selected
text) or in the Universal Editor properties panel, and the Style options of the Proxy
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
| `proxy-text.js` | Reads the key-value settings, keeps the rich-text cell editable on the page (moves its instrumentation, sets the toolbar filter on it in the editor if missing), turns style links into styled text on the page, loads the on-page toolbar in the editor and runs Enable Text Animation. |
| `proxy-text-editor.js` | The on-page toolbar for selected text (Universal Editor only): Colour, Text style and Paragraph alignment, saved as style links. |
| `proxy-text.css` | Maximum width, Text Style, Text Colour, Alignment (whole text and style links), the on-page toolbar and the word animation. |
| `proxy-text-config.js` | Pure settings normalisation, style-link parsing and writing, the toolbar's entries, keys and position, word splitting and animation delays (unit tested). |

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

The Style tab's Text Style, Text Colour and Alignment set the whole text. Selected
text gets its own with the on-page toolbar (below), which wins over the Style tab.
White and Grey 200 are intended for dark backgrounds; authors must maintain
sufficient contrast.

## Editing in Universal Editor: on the page and in the panel

The rich-text cell keeps its on-page editing instrumentation (`moveInstrumentation`),
so the text can be edited on the page (double-click it) and in the properties panel
(Content tab, field Text). Universal Editor therefore lists it as its own "Text" item
under Proxy Text, and a click on the words selects that item; the block's Style tab is
on the Proxy Text item. (From `c87d656` the instrumentation was removed to make Proxy
Text one item; the on-page toolbar needs on-page editing, so it is back.)

## Style for selected text: on-page toolbar and style links

Published rich text keeps no classes or inline styles: colours, classes and alignment
set in rich text are removed when the page is published (checked with the
Edge Delivery conversion). It keeps links. So selected text is styled through links,
written by an on-page toolbar so authors never type a code.

**Using it.** Double-click the text on the page and select words: a toolbar appears
next to them with Colour (Black, Grey 600, White, Grey 200, Remove colour), Text style
(Display 1-3, Body 1-3, Label 1, Remove text style) and Paragraph alignment (Left,
Center, Right, Reset to the Style tab). The selection's current values show pressed.
Keyboard: Alt+Shift+1-4 colour the selection (Alt+Shift+0 removes the colour), Alt+F10
moves to the toolbar (arrow keys, Home, End, Enter), Escape returns to the text with
the selection kept.

**What is saved** (`styleOfLink` / `hrefWithCodes` in `proxy-text-config.js`):

| Selection | Saved as | On the page |
|---|---|---|
| Text without a link | a style-only link to codes: `#display-3+grey-600` | `span.proxy-text-style-* proxy-text-color-*`, not a link; the paragraph's own style when the link is the whole paragraph |
| A real link | its address with `tcs-style`: `https://www.tcs.com/services?tcs-style=grey-600` | the link, with its address (parameter removed), title and target, and the classes |
| Paragraph alignment | the code on a link of the paragraph, or the whole paragraph linked to `#center` | `proxy-text-align-*` on the paragraph |

Codes: colours `black`, `grey-600`, `white`, `grey-200`; text styles `display-1..3`,
`body-1..3`, `label-1`; alignment `left`, `center`, `right`; one per kind, joined with
`+` (written in that order). So text can be a link and styled at the same time. Colour
links written before (`#grey-600`, or this page's URL with it) and spans saved by the
earlier toolbar colour menu keep their colour. `#anchor-*` and other links are untouched.

**How.** The toolbar (`proxy-text-editor.js`, loaded only in the editor) edits with the
browser's editing commands (`createLink`, and its opposite to remove a style), as typing
does, so the editor saves the change; a real link's address is set directly (relinking
would drop its title) and an `input` event is sent. Style-only links left with only
spaces lose their link, as publishing drops a link's whitespace-only text. In the editor
`proxy-text.js` changes nothing in the content (it is what Universal Editor saves):
`proxy-text.css` styles the links by their address. On the page `proxy-text.js` turns
them into the classes.

**To verify in Universal Editor** (not possible from the development environment):
that the toolbar appears while editing on the page, that its changes are saved (reload
after editing), and how it sits next to Universal Editor's own toolbar.

## Rich-text toolbar (filter `proxy-text`)

Format: bold, italic, underline, strikethrough, inline code. Blocks: paragraph, H1-H6.
Lists: bullet, ordered. Indent, outdent. Insert: link, unlink, image, special characters.
Superscript, subscript. Editor:
remove formatting, clean up unsupported tags, paste as text.
Governance lists `proxy-text` as a container with no children: its filter only sets the toolbar.

No text colour or alignment: they write inline styles, which publishing removes (they
showed in the editor only). The on-page toolbar (above) styles selected text and the
Style tab the whole text.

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
