# CSS and responsive design system

- **Rules:** coding standards `references/css-standards.md` (`CSS-*`) and
  `references/performance.md`.
- **Source of truth for values:** `styles/global.css`, generated from the nine local
  variable collections of the Figma "TCS Design System V2" file (SEMTwPjjpp6tDJihN9Majl).
  Each Figma token names its variable (`Figma: <variable>`); values that aren't Figma
  variables are marked `[extension]`.
- **Structure:** 17 numbered sections (01 Color Primitives … 09 Breakpoints in `:root`,
  then 10 Reset … 16 Accessibility, 17 Compatibility Aliases). Three levels: primitive,
  semantic, component. Mobile and Light are the defaults; Tablet/Desktop overrides are
  in section 15, Dark roles in `.theme-dark`.
- **Verified:** 2026-12-29 on branch `feature/tcs-design-system-v2-styleguide` (from `ae87e57`).

## 1. Files and cascade

| Order | File | Layer | Purpose |
|---|---|---|---|
| 1 | `styles/default.css` | `default` | Browser normalisation: box model, margins reset (spacing belongs to global/block CSS), inherited typography, media never overflows, forms, tables, link underline kept, `[hidden]` honoured |
| 2 | `styles/global.css` | `global` | Design system: primitives, roles, type scale, spacing, layout, themes, base element styles, buttons, sections, media utilities, accessibility utilities |
| 3 | `styles/styles.css` | unlayered | Entry point: layers, `@import`s, EDS loading rules (`body` hidden until `.appear`), legacy aliases for header/footer, `--nav-height: 4rem` |
| 4 | `styles/block-options.css` | unlayered | Additional properties classes (anchor, hide, animation, padding, margin, with `!important` so they win) |
| 5 | `blocks/tcs-proxy/proxy-section/proxy-section.css` | unlayered | section properties |
| 6 | `blocks/**/<name>.css` | unlayered | per block, loaded by `loadBlock`; always beats layers 1-2 |
| 7 | `styles/lazy-styles.css` | | after LCP (empty) |
| – | `styles/fonts.css` | | Roboto `@font-face` (unused: the design font is Inter, which isn't self-hosted, risk R-04) |

Because block CSS is unlayered, it never needs extra specificity to override global styles.
Keep block selectors short and scoped (`.teaser .teaser-media`).

## 2. Tokens (use roles, not primitives)

| Category | Use in block CSS | Primitives behind them (don't use directly) |
|---|---|---|
| Colour roles | `--color-surface-canvas/-panel/-presentation/-media-metadata/-image-overlay`, `--color-text-primary/-secondary/-section-supporting/-hero-accent/-testimonial-quote/-statistic-accent/-on-media`, `--color-border-subtle/-strong/-default`, `--color-icon-muted`, `--color-media-protection-tint`, `--color-action-primary/-hover/-pressed/-on-primary`, `--color-focus-ring`, `--color-status-*`, `--color-link(-hover/-pressed)`, `--color-disabled-*`, `--color-background-page/-alt` | `--color-blue-025…950`, `--color-yellow-100…900`, `--color-black`, `--color-grey-050…900`, `--color-white`, `--color-teal-pastel` |
| Brand aliases | `--color-primary` (= Action/Primary); `--color-secondary`, `--color-accent(-subtle)` [extension] | |
| Typography | `--font-family-heading/-body` (Inter), `--font-family-mono` [extension]; per text style `--font-size-*`, `--font-weight-*`, `--line-height-*`, `--letter-spacing-*` for `display-1…3`, `heading-1…5`, `body-1…3`, `label-1` (sizes change at the breakpoints); `heading-6` [extension]; scale `--font-size-scale-0…18`, weights `--font-weight-thin…black` | |
| Spacing | `--padding-lr` (gutter 16/24/80px), `--padding-tb` (section 40/80/120px); `--spacing-xsmall/small/medium/large/xlarge`; fixed `--space-0…6000` (4px … 240px); `--space-negative-*` (overlap only) | |
| Layout | `--layout-fixed-max-width` 90rem (1440px) [extension], `--layout-content-max-width` (= `--header-lockup-width`, 1280px), `--layout-media-max-width` 120rem [extension] | |
| Shape | `--radius-s/m/l/xl/full`, `--border-width-100…500`, `--blur-100`, `--depth-*`, `--section-border-radius` | |
| Elevation | `--shadow-s/m/l` [extension, built from the depth tokens] | |
| Motion | `--motion-duration-fast/base/slow`, `--motion-easing-standard` [extension]; collapse to 0ms under `prefers-reduced-motion` | |
| Component | Figma component values: `--columns-2/3-min-width`, `--carousel-gap`, `--carousel-card-width-3/4`, `--text-image-overlap-*`, `--footer-*`, `--header-lockup-*`, `--careers-*`, `--card-tag-font-size`, `--editorial-*`, `--statistic-label-line-height`, `--form-*`, component colours (`--ai-pillars-*`, `--autonomy-*`, `--prompt-bar-*`, `--footer-pill-background`, `--careers-photo-backing`) | |
| Compatibility | section 17: `--layout-gutter(-mobile/-tablet/-desktop)`, `--section-spacing`, `--component-gap`, `--font-family-primary/-secondary`, `--line-height-display/-heading`, `--letter-spacing-display` point to the tokens above; prefer the new names in new code | |
| Layers | `--z-index-base/raised/dropdown/sticky/header/overlay/modal/toast` | |
| Focus | `--focus-ring-width` (3px), `--focus-ring-offset`, `--color-focus-ring` | |
| Icons | `--icon-size-s/m/l` (24/32/40px) | |
| Anchors | `--sticky-header-offset` (= `--nav-height` when a header exists) | |

Themes:
- `.theme-light` and `.theme-dark` (and `main .section.dark`) redeclare every role whose
  Light and Dark values differ (Dark Surface/Panel is Blue/950), so
  any block inside a themed section adapts with no extra CSS.
- Tokens that reference roles are redeclared too: `var()` resolves where it is declared.

Don't redeclare global tokens in a block (`CSS-*`). A block may define its own
`--<block>-*` custom properties, as the section does with `--section-background-*`.
Header and footer still use the legacy aliases (`--text-color`, `--body-font-size-s`, …):
grandfathered, don't copy them.

## 3. Breakpoints and responsive rules

| Name | Query | Notes |
|---|---|---|
| Mobile | default (no query) | write mobile first |
| Tablet | `@media (width >= 37.5rem)` | 600px [figma] |
| Desktop | `@media (width >= 75rem)` | 1200px [figma] |
| Header only | `(min-width: 56.25rem)` in `header.js`/`header.css` | 900px, a pre-existing exception |

Custom properties can't be used in media queries, so write the rem values literally. Use
rem everywhere: lengths scale with the user's font size, and rem media queries follow the
browser default.

## 4. Media guidelines (what the code does)

| Situation | Rule in `global.css` |
|---|---|
| Default `main img` | `width: auto`, max 100% of the container (default.css), never upscaled past its natural size |
| Fill the container | `.responsive-media` (on the block, picture or element): width 100%, so a small rendition can upscale; use with large renditions only |
| Cap very wide media | `.media-constrained`: max 1920px, centred (opt-in) |
| Fill a sized box | `.media-cover` / `.media-contain` with `--media-focal-point` (object-position) |
| Text aligned inside a full-bleed block | `.content-layout` (and `.content-layout.full-width`) |

- **Max-width doesn't prevent pixelation.** The delivered rendition must be at least the
  display size times the device pixel ratio.
- Use `createOptimizedPicture(src, alt, eager, breakpoints)` (aem.js). It emits WebP plus
  a fallback with width parameters. The section uses 750px below 600px and 2000px above
  (`proxy-section.js`).
- Set `eager` only for the LCP image (the first section).
- Reserve space with an `aspect-ratio` or the image's dimensions to avoid layout shift.
- Below the fold: `loading="lazy"` (the default in `createOptimizedPicture`).
- Video: no video block or pattern exists in the repo (**NOT VERIFIED**). Follow
  `ARCH-10` (load on interaction or near the viewport, poster, reserved size) when one is
  added.

## 5. Accessibility states provided globally

- Focus ring tokens are applied to links and buttons in `global.css`. Primary buttons use a
  text-coloured ring.
- Buttons have disabled styles.
- `.visually-hidden` hides content visually only.
- Reduced motion collapses the motion tokens, and block animations are skipped.

Blocks must not remove the outline without a visible replacement.

## 6. Where a new style goes

| Need | File |
|---|---|
| A value used by many blocks | a token in `global.css` (team agreement; mark its status) |
| Default content styling (headings, text, buttons, links) | `global.css` |
| One block | that block's CSS |
| A block option for all blocks | `block-options.css` + `models/_additional-properties.json` (team-wide) |
| Section property | `proxy-section.css` (`section-development.md`) |
| Below-the-fold global CSS | `lazy-styles.css` |
