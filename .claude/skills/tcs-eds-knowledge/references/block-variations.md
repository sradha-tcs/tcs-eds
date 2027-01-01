# Block variations

- **Rules:** `ARCH-07` (variants are options, not copies), `UE-04` (options), `UE-08`
  (backward compatibility).
- **Checklist:** `templates/variation-checklist.md`.
- **Verified:** 2026-12-27 at `635bf3c`. No block in the repo has a variation yet (the
  catalog shows "none" for every component). The mechanism below is verified through the
  shared block options, which use the same `classes_*` mechanism on every block.

## 1. How variations work here

| Question | Answer in this repo |
|---|---|
| 1. How they're implemented | A `classes` field (or `classes_<group>` fields) in the block's model. Universal Editor stores the chosen values; AEM renders them as extra classes on the block element: `<div class="teaser dark">`. `decorateBlock()` (aem.js) uses the **first** class as the block name, so the variation is never the first class. |
| 2. Variation names | The option `value` is the class. Use lowercase kebab-case, specific to the block (`image-left`, `compact`). Avoid the shared option classes (`anchor-*`, `hide-block`, `animate-*`, `padding-*`, `margin-*`, `animate-ready/in/done`). |
| 3. How authors select them | A `select` (one variation) or `multiselect` (combinable flags) in the block's properties panel. Put it on the Content tab, before the Additional properties tab. |
| 4. Persistence | Stored as the field value on the block's node in AEM (`classes` or `classes_<group>`). Renaming a value breaks saved content (`UE-08`). |
| 5. How classes are applied | Automatically by AEM markup, so no JS is needed to add them. Verified with the Additional properties: `classes_hide-block` → `.hide-block` styled in `styles/block-options.css`, `classes_animation` → `animate-*` read by `setupBlockAnimation()` in `scripts/scripts.js`. |
| 6. Variation CSS | In the block's own CSS: `.teaser.image-left .teaser-media { … }`. Scope every selector to the block plus the variation class. |
| 7. Variation JS | Branch inside the same `decorate(block)`: `if (block.classList.contains('carousel')) { … }`. Never a second block. Read the class once at the top (`const isCarousel = …`) and keep shared steps shared; the variation branch only adds or changes what differs (`decorators.md` section 4.2, step 5). The shared block options (`anchor-*`, `animate-*`) are applied by `loadBlock()` after `decorate` returns: don't handle them in the block. |
| 8. Default behaviour | The default (no class, or option value `""`) must keep working. Give the field `"value"` set to the default option, and make the CSS default the no-class case. |
| 9. Section themes | A section's Style sets `.theme-light` (Grey) or `.dark` (Dark) on the section, and the colour roles cascade into every block. Use role tokens (`--color-text-primary`, `--color-surface-panel`, …), never fixed colours, so every variation works in both modes without extra rules. A variation may set its own surface (for example `background: var(--color-surface-canvas)`); check its contrast in both modes. |
| 10. Responsive | Each variation is mobile first and is checked at 320, 600, 900, 1200 and 1440 px, in Fixed Width and Full Width sections. |

## 2. Model snippet

```json
{
  "component": "select",
  "name": "classes",
  "label": "Layout",
  "description": "Image position on wide screens.",
  "valueType": "string",
  "value": "",
  "options": [
    { "name": "Image on top (default)", "value": "" },
    { "name": "Image left", "value": "image-left" },
    { "name": "Image right", "value": "image-right" }
  ]
}
```

For more than one independent option, use element grouping: `classes_layout`,
`classes_emphasis` (each a `select`). Class fields render as classes, not cells. For
`xwalk/max-cells`, `classes` and every `classes_*` field (the 11 shared block options
included) form one group, so **together they count as one cell**. The fragment model,
`reference` plus 11 `classes_*` fields, counts 2 and passes. A content block that already
has 3 content cells plus the shared options is at the limit (validation scenario 4,
`../VALIDATION-REPORT.md`).

## 3. Procedure ("Create a new <X> variation")

1. **Locate the block.** Find it in `component-catalog.md` and with
   `grep -rln "<x>" blocks`. If it doesn't exist, stop and tell the user. For example,
   there is **no Image Gallery block** in this repo today. Offer the choice: create it as a
   new block (`block-development.md`), or use an existing component. Never invent the
   block's structure.
2. **Inspect** its `_<name>.json` model and `<name>.js`/`.css`. Note the existing `classes`
   field, its values and how the JS branches on them.
3. **Add the option** to the existing field (append; never rename or reorder values that
   content may use). If there's no field yet, add `classes` with the default `""`.
4. **Style it** in the block CSS, scoped `.<name>.<variation>`. Use tokens only.
5. **Script it** only if behaviour differs: branch in `decorate`.
6. **Preserve** the existing variations: no selector changes to them unless requested.
7. **Build:** run `npm run build:json` and `npm run lint`.
8. **Validate authoring:** in Universal Editor, switch between the variations on one
   instance. The class changes and the block re-renders without a reload.
9. **Validate rendering:** check every variation at the five widths, in both Style Modes,
   with empty optional fields.
10. **Report:** the files, the option values added, the screenshots or DOM checks made,
    and what was **NOT RUN**.

## 4. Don'ts

- Don't copy a block to make `teaser-dark` (`ARCH-07`).
- Don't add a variation that needs different fields: that's a different block.
- Don't add `!important` except in the shared block-option utilities (which use it so
  option spacing wins).
- Don't style variations from `styles/global.css`.
