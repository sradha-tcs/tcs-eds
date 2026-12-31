# TCS Proxy: Proxy Button

**Proxy Button** is a standalone TCS block in the TCS Proxy group: a key-value EDS block
(`core/franklin/components/block/v1/block`, block `proxy-button`) that replaces Adobe's
Button in the add menu and does not reference Adobe's file (`models/_button.json`). It provides button, icon and text-link
views; primary, secondary and tertiary styles; icons; alignment; new-window and modal
behaviour; text decoration; and the standard Additional properties plus Motion Speed and
Animation Trigger, as in the Proxy button sheet.

Why a block: Adobe's button resource (`core/franklin/components/button/v1/button`)
renders only the link, text, title and `<strong>`/`<em>`, so none of the TCS fields
would reach the page. The replacement is recorded with its reason in `replacedByBlocks`
of `../shared/upstream-manifest.json`.

## Files

| File | Purpose |
|---|---|
| `proxy-button.model.json` | The `proxy-button` definition (block resource type and template) and the `proxy-button` model, all TCS-owned. Its only references are the shared Additional properties fields, one by one. |
| `proxy-button.js` | Reads the key-value rows and builds `p.button-wrapper > a` with the label, icon, new-window and modal behaviour. |
| `proxy-button.css` | Scoped styles for the views, alignment and text decoration. |
| `proxy-button-config.js` | Pure setting defaults, option normalisation, classes and icons. |

## Fields (model `proxy-button`)

| Field | Property | Notes |
|---|---|---|
| Link | `link` | aem-content, with the sheet's help text. A bare web address (`www.google.com`, `google.com/about`) gets `https://` (`normalizeHref()`); paths, `#anchors`, `mailto:`/`tel:` and file names such as `about.html` are kept as authored. |
| Text, Title | `linkLabel`, `linkTooltip` | The sheet's help texts. Not named `linkText` / `linkTitle`: AEM folds those into the link and drops them when the link isn't an AEM resource or an `http(s)://`/`#` address (so `www.google.com` showed the address instead of the Text). As their own rows they always render. Content saved as `linkText` / `linkTitle`, or folded into the link, is still read; the tooltip `decorateButtons()` copies from the link text is not used. |
| Button Type | `linkTarget` | `default` / `newWindow` / `modal`. The spreadsheet's `linkType` (and `buttonType`) are read as aliases; `linkType` itself is Adobe's strong/em field and `buttonType` fails `xwalk/no-orphan-collapsible-fields`. |
| Style tab: View, Style, Icon, Alignment, Text Decoration | `linkView`, `linkStyle`, `linkIcon`, `linkAlignment`, `textDecoration` | Style is hidden for the Link view; Icon is shown only for the Icon view. |
| Additional properties | shared | Every field of `models/_additional-properties.json`, referenced one by one in its order (a unit test fails if the shared tab gains a field this list lacks). |
| Motion Speed (Additional properties, after Animation type) | `classes_motionSpeed` | Medium (blank, 0.6 s), Fast `motion-fast` (0.3 s), Slow `motion-slow` (0.9 s). Shown when an Animation type is chosen. |
| Animation Trigger (after Motion Speed) | `classes_animationTrigger` | On Scroll / Viewport Entry (blank), On Page Load `motion-on-load`. Shown when an Animation type is chosen. |

Dialog tabs as in the spreadsheet: Content (Link, Text, Title, Button Type), Style, Additional
properties.

Matches the Proxy button sheet, except these property names:
- Text and Title are stored as `linkLabel` / `linkTooltip`, not `linkText` / `linkTitle`
  (see the table above): buttons saved before this change keep showing their text, but
  their dialog's Text and Title are empty until entered again.
- Button Type is stored as `linkTarget`, not the sheet's `linkType`: `linkType` is
  Adobe's link field that only wraps the link in strong/em (a key-value block would fold
  it into the link), and `buttonType` fails `xwalk/no-orphan-collapsible-fields`. Content
  saved under either name is still read.
- Motion Speed and Animation Trigger are `classes_motionSpeed` / `classes_animationTrigger`
  (the sheet's `motionSpeed` / `animationTrigger`): the `classes_` prefix is what makes
  them block classes. The behaviour is in `setupBlockAnimation()` (`scripts/scripts.js`)
  and `styles/block-options.css`; only Proxy Button's dialog offers them.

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
