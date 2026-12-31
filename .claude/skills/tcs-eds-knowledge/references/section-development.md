# TCS Proxy Section development

Authoritative detail: `blocks/tcs-proxy/proxy-section/README.md`. The values come from
`blocks/tcs-proxy/proxy-section/section-config.js`, which the browser and the section
validator both import. Verified 2026-12-27 at `635bf3c`.

## 1. Files and flow

| File | Role |
|---|---|
| `proxy-section.model.json` | definition `proxy-section` (template `model: proxy-section`, `name: Proxy Section`), model `proxy-section` (Adobe `name` + 10 TCS fields, no `style`), filter `section` |
| `section-config.js` | approved values, defaults, `toAnchorId()`, `resolveSectionConfig()` (pure, no DOM) |
| `proxy-section.js` | `decorateProxySections(main)`: idempotent (`WeakSet`), runs after Adobe's `decorateSections()` from `decorateMain` and from `editor-support.js` |
| `proxy-section.css` | the section classes, unlayered, imported by `styles/styles.css` (render-blocking) |
| `blocks/tcs-proxy/proxy-section/tools/section-model-check.mjs` | Checks that model, config, CSS and registration stay in sync (84 at `635bf3c`; the count grows with each option, so don't rely on it) |
| `upstream-baseline.json` | Adobe ref and `filterExclusions` (hero, cards, columns) |

```
section-metadata rows ─► aem.js decorateSections ─► data-sectionwidth (or data-contentwidth, saved before 2026-12-31),
                                                     data-textwidth, data-sectionstyle (or data-stylemode /
                                                     data-backgroundcolorlight, saved before 2026-12-31),
                                                     data-roundededge, data-backgroundimage,
                                                     data-backgroundimagedescription, data-backgroundoverlay,
                                                     data-backgroundposition, (id on published pages / data-id in editor)
                       ─► resolveSectionConfig(dataset) ─► classes + image layer + anchor id (proxy-section.js)
```

## 2. Features

| Feature | Field (default) | Result | Rule |
|---|---|---|---|
| Width Type: Full / Fixed Width | `sectionWidth` (`full-width`); sections saved earlier store `contentWidth`, still read (`readValue()`) | `.full-width` / `.fixed-width` on every section (the default applies even when nothing was saved; it was Fixed Width before 2026-12-31) | `global.css` section 7: `main > .section > div { width: 100%; max-width: var(--layout-fixed-max-width) /* 90rem = 1440px */; margin-inline: auto; padding-inline: var(--layout-gutter) }`; `.full-width > div { max-width: none; padding-inline: 0 }`, default content keeps the gutter |
| Text width | `textWidth` (`text-width-default`; `text-width-right-space`) | `.text-width-right-space` (the default adds no class) | `proxy-section.css`: from 75rem, `.default-content-wrapper > *` takes `max-inline-size: 50%`; blocks keep their width; no effect in a Columns Container |
| Style | `sectionStyle` (`""` Default; `bg-grey` Grey, `bg-dark` Dark). Replaced Style Mode and Background Color on 2026-12-31; sections saved earlier map through `legacyStyle()` (Dark Mode → Dark, Light grey → Grey, White / None → Default) until a Style is saved | Default: no class, the section inherits (a fragment inside a Dark section stays dark). Grey: `.bg-grey.theme-light.light`. Dark: `.bg-dark.dark`. An unknown value (e.g. `bg-navy-color`, `bg-dark-green`, not added yet) falls back to Default with a console warning | no block CSS: `global.css` `main > .section.light` / `.dark` paint `--color-background-alt` (Grey 050 / Blue 950) as a band (`margin: 0; padding-block: var(--padding-tb)`); `.theme-light` / `main .section.dark` set the colour roles |
| Rounded Edge | `roundedEdge` (`false`) | `.rounded-edge` (`--section-border-radius` = `--radius-xl` 1.5rem [placeholder]); Fixed Width panels are capped at 1440px and centred | |
| Background Image | `backgroundImage` (reference) | `.has-background-image` + `.section-background` layer (`z-index: -1`, cover); site media gets 750/2000px renditions; the first section loads eagerly (possible LCP) | |
| Image Alt Text | `backgroundImageDescription` (shown when an image is set) | empty: decorative CSS background, layer `aria-hidden="true"`. Filled: `<picture>` with that alt text | |
| Image Overlay | `backgroundOverlay` (`true`) | `::after` scrim `--color-surface-image-overlay`; off adds `.no-background-overlay` | |
| Image Focal Point | `backgroundPosition` (`center`; top, bottom, left, right) | `--section-background-position` | |
| Anchor name | `id` (regExp `^#?[a-z0-9][a-z0-9-]*$`) | section `id`, kept as typed without the optional `#` by `toAnchorId()`, unique (first wins; never takes an id another element owns); `scroll-margin-top: var(--sticky-header-offset)` | |

Sections with a visible background (dark, light-canvas, image) become bands: margins 0,
padding `--section-spacing`.

## 3. Layout values: proposed versus implemented

The brief proposes gutters of 24/32/48 px for mobile, tablet and desktop. **The repository
implements the Figma values instead**:

| | Mobile (< 600px) | Tablet (600-1199px) | Desktop (>= 1200px) |
|---|---|---|---|
| `--layout-gutter` (global.css) | `--space-400` = 16px | `--space-600` = 24px | `--space-2000` = 80px |
| `--section-spacing` | 40px | 80px | 120px |

Max widths: Fixed 1440px (`--layout-fixed-max-width`, gutters included); text lockup
1280px (`--layout-content-max-width`); media cap 1920px (`--layout-media-max-width`, opt-in
`.media-constrained`).

Confirm with the UI style guide before changing anything. A change goes in `global.css`
tokens only, never in block CSS. It is recorded as a gap in `VALIDATION-REPORT.md`.

## 4. Two section models

| Model | Sections | Dialog |
|---|---|---|
| `proxy-section` | inserted after PR #9 (template `model: proxy-section`) | Section Name + TCS fields, no Style |
| `section` (Adobe) | inserted earlier (all 13 sections on Author on 2026-12-27) | Section Name + Style (Highlight) |

Both render through the same runtime. Keep `.highlight` working: `global.css` tints it,
and Style Default adds no class, so it never paints over it. Never assume
a section has the TCS fields. Moving old sections to the new dialog means changing their
`model` property on AEM. That is a content migration, and it needs explicit approval.

## 5. Change procedures

- **Add a Style value (e.g. Navy `bg-navy-color`, Dark Green `bg-dark-green`, pending):**
  1. It needs an approved colour token first; none exists for navy or green yet.
  2. Add it to `section-config.js` `SECTION_STYLES` (label and global classes) and to the
     `sectionStyle` field `options` in the model. The section validator checks options,
     default and labels, and that every class is styled in `global.css`.
  3. Prefer existing global classes; a new colour needs a reusable global rule, never hex
     values in block CSS.
- **Add a section property:**
  1. Follow `proxy-overlays.md` 4.1: model field + `tcsExtensions` + `section-config.js`
     (default and options) + `resolveSectionConfig` + `enhanceSection` + CSS.
  2. Remember the `xwalk/max-cells` allowance of 12 for `proxy-section` (10 cells used) and
     17 for `columns-container`, which reuses every Proxy Section field (16 used).
- **Change theme behaviour:**
  1. The tokens live in `global.css` (`.theme-light`, `.theme-dark`); the section maps to
     them.
  2. Check both section models, each Style, nested fragments, images with overlay on and
     off, and contrast (the Dark-over-image adjustment in `proxy-section.css`).
- **Validate:**
  1. Run `npm run build:json` (section checks) and `npm run lint`.
  2. On the preview, check the classes on `main > .section`, the computed
     `background-color`, the widths 320/600/900/1200/1440, `#anchor` navigation under the
     header, and the console warnings.

## 5a. How the decorator works

The section decorator's contract (how properties are read, mapped to classes, inherited by
nested blocks, made unique as anchors and protected against repeated decoration) is in
`decorators.md` section 3. Every function of `proxy-section.js` and `section-config.js`,
with its side effects: `function-catalog.md`.

## 6. Known issues

- R-13: heading `scroll-margin-top` is smaller than the 4rem mobile header. Section anchors
  use `--sticky-header-offset`.
- Light Mode None keeps light text colours. Use it only on light page backgrounds.
- G-22: a fragment section whose Anchor Name equals a page section's gets the same `id`
  (verified in round 3). The fragment is decorated before it is inserted, so
  `decorateAnchor` checks uniqueness inside the fragment only. Not fixed; a code change
  needs approval.
