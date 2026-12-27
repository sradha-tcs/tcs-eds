# CSS standards

Lint baseline: Stylelint 17 with `stylelint-config-standard` on `blocks/**/*.css` and
`styles/*.css`. It enforces, among others, media-query range notation
(`(width >= 37.5rem)`), kebab-case custom properties and no duplicate selectors.

Docs: [Good practices, CSS](https://www.aem.live/docs/dev-collab-and-good-practices),
[Keeping it 100](https://www.aem.live/developer/keeping-it-100),
[WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## How styles are organised here

| Layer / order | File | Contents |
|---|---|---|
| `@layer default` | `styles/default.css` | Reset |
| `@layer global` | `styles/global.css` | TCS tokens (Figma "TCS Design System V2"), base type, links, buttons, focus, sections, themes |
| unlayered | `styles/styles.css` | EDS loading rules (`body.appear`, header/footer visibility), legacy aliases |
| unlayered | `styles/block-options.css` | Additional-properties options (`anchor-*`, `hide-block`, `animate-*`, `padding-*`, `margin-*`) |
| unlayered | `blocks/tcs-proxy/proxy-section/proxy-section.css` | TCS section properties |
| unlayered, per block | `blocks/**/<name>.css` | Block styles. Always beat `default` and `global` without extra specificity. |
| after LCP | `styles/lazy-styles.css`, `styles/fonts.css` | Below-the-fold global CSS, fonts |

## CSS-01 Scope every block selector (MUST)
- **Rule:** Every selector in a block CSS file starts with the block class
  (`.teaser …`), or `main .teaser` if it must beat a global rule.
- **Why:** Block CSS is unlayered and loads on any page using the block; unscoped
  selectors leak site-wide.
- **Do:** `.teaser .teaser-media { … }`
- **Avoid:** `.media { … }`, element selectors without the block prefix, and the
  class names `<block>-container` / `<block>-wrapper` (reserved for the section and
  block wrappers EDS creates).
- **Private names:** prefix private classes and custom properties with the block name
  (`.teaser-media`, `--teaser-gap`). Do not prefix authorable option classes
  (`.teaser.dark`).
- **Structure blocks:** `header` and `footer` CSS may scope with the landmark element
  (`header nav …`, `footer .footer …`), as the existing files do.
- **Validate:** list selector lines that don't start with the block scope, then review
  each hit (comma-continued lines can be false positives):
  `grep -nE '^[^ @/}*]' blocks/<group>/<name>/<name>.css | grep -vE '^[0-9]+:(main )?\.<name>\b'`
  (for header/footer use `grep -vE '^[0-9]+:(header|footer)\b'`).

## CSS-02 Use TCS semantic tokens (MUST)
- **Rule:** Use the semantic tokens in `styles/global.css` section 2, not primitives
  and not legacy aliases.

| Use | Tokens |
|---|---|
| Text, surfaces | `--color-text-primary`, `--color-text-secondary`, `--color-background-page`, `--color-background-alt`, `--color-surface-*` |
| Actions, links | `--color-action-primary`, `--color-action-hover`, `--color-action-pressed`, `--color-link*` |
| Borders, status | `--color-border-subtle`, `--color-border-strong`, `--color-status-*` |
| Focus | `--color-focus-ring`, `--focus-ring-width`, `--focus-ring-offset` |
| Type | `--font-family-primary`, `--font-family-heading`, `--font-size-*`, `--line-height-*`, `--letter-spacing-*`, `--font-weight-*` |
| Space | `--space-*` (scale), `--spacing-small/medium/large/xlarge` (responsive), `--component-gap`, `--section-spacing` |
| Layout | `--layout-content-max-width`, `--layout-gutter`, `--nav-height` |
| Shape, depth, motion | `--radius-*`, `--shadow-*`, `--border-width-*`, `--z-index-*`, `--motion-duration-*`, `--motion-easing-standard` |
- **Why:** Tokens follow Figma, switch with themes (`.theme-dark`, `.section.dark`) and
  collapse for reduced motion.
- **Avoid:** Hex colours, raw font stacks, `px` spacing in block CSS; using
  `--color-blue-600` where `--color-action-primary` exists; `[placeholder]` tokens as
  if final (ask the UI team).
- **Exceptions:** Legacy aliases (`--text-color`, `--link-color`, …) remain only for
  existing header/footer CSS (CORE-14). New or changed declarations use semantic
  tokens; untouched declarations stay as they are unless the request is a migration.
- **Dark and theme options:** a block's dark variant uses the existing theme class, not
  re-declared tokens. Make the option value `theme-dark` (the `classes` select stores
  it as a block class, and `global.css` `.theme-dark` switches the colour roles), or
  have the block's JS add `theme-dark` when its `dark` option is present. Never copy
  token values into the block.
- **New tokens:** add to `global.css` with a `[figma]`/`[derived]`/`[placeholder]`
  marker, never in a block.

## CSS-03 Mobile first, fixed breakpoints (MUST)
- **Rule:** Base styles are for the smallest screen. Enhance with `min-width` range
  queries only. Do not mix `min-width` and `max-width`.

| Breakpoint | Query | Source |
|---|---|---|
| Tablet 600px | `@media (width >= 37.5rem)` | Figma, `global.css` |
| Header desktop 900px | `@media (width >= 56.25rem)` | Adobe convention, header only (keep in sync with `isDesktop` in `header.js`) |
| Desktop 1200px | `@media (width >= 75rem)` | Figma, `global.css` |
- **Why:** Adobe recommends 600/900/1200 min-width breakpoints; Figma defines 600 and
  1200. Rem breakpoints follow the user's font-size setting.
- **Avoid:** `max-width` queries, new breakpoint values, `px` in media queries.
- **Exceptions:** A new 900px usage outside the header needs a design reason in the PR.
  "Tablet" is 600–1199px (Figma); in the header it spans two layouts (hamburger below
  900px, desktop nav from 900px), so header work checks both. Existing JS in
  `scripts.js` (`window.innerWidth >= 900` for fonts) predates this rule.
- **JS:** `matchMedia` must use the same rem value as the CSS.

## CSS-04 Units and fluid sizing (MUST)
- **Rule:** rem for lengths and type, `%`/`fr`/`min()`/`max()`/`clamp()` for fluid
  layout, unitless `line-height`. `px` only for hairlines (`1px` borders) where a token
  does not exist.
- **Why:** Supports 200 % text resize and 400 % zoom (WCAG 1.4.4, 1.4.10).
- **Avoid:** Fixed `height` on text containers, `vw`-only font sizes (break zoom).
  Prefer `min-height`, `aspect-ratio`, intrinsic sizing.

## CSS-05 Layout with Grid and Flexbox (MUST)
- **Rule:** Grid for two-dimensional layouts, Flexbox for one-dimensional alignment,
  `gap` for spacing between items. Use logical properties
  (`margin-inline`, `padding-block`, `inset-inline-start`).
- **Do:**
  ```css
  .teaser { display: grid; gap: var(--component-gap); }

  @media (width >= 37.5rem) {
    .teaser { grid-template-columns: 1fr 1fr; align-items: center; }
  }
  ```
- **Avoid:** Floats, absolute positioning for layout, negative margins to fix spacing,
  magic-number offsets.
- **Exceptions:** Absolute positioning for overlays inside a positioned block (image
  text overlays, badges), with the content still readable at 400 % zoom.

## CSS-06 Layout stability (MUST)
- **Rule:** Reserve space for anything that loads late: images (`width`/`height`
  attributes or `aspect-ratio`), embeds, the header (`--nav-height`), animated items
  (animate with `transform`/`opacity` only).
- **Why:** CLS ≤ 0.1.
- **Avoid:** Inserting content above existing content after load; animating `height`,
  `top`, `margin`.

## CSS-07 Specificity and `!important` (MUST)
- **Rule:** Keep specificity low: block class plus one or two classes. Decorate extra
  classes in JS instead of writing long descendant chains.
- **Avoid:** IDs in selectors, `!important`, new selectors deeper than three compounds
  (existing deeper header selectors are grandfathered, CORE-14).
- **Exceptions:** `block-options.css` uses `!important` on purpose so an author's
  option wins. Any other `!important` needs a comment explaining why.

## CSS-08 Focus, states and touch targets (MUST)
- **Rule:** Never remove focus outlines. The global `:focus-visible` ring
  (`--focus-ring-width solid --color-focus-ring`) applies everywhere; override only to
  keep it visible on a dark or image background (3:1 contrast, WCAG 2.4.7, 1.4.11).
- **Rule:** Interactive targets are at least 24 × 24 CSS px (WCAG 2.5.8); design for
  44 × 44 on touch. Provide hover, focus, active and disabled states using tokens.
- **Rule:** Style state through ARIA attributes (`[aria-expanded='true']`,
  `[aria-current='page']`), as the header's nav sections do. (The header's hamburger
  button itself still misses `aria-expanded` and the 24px target: risk R-12.)
- **Avoid:** `outline: none` without an equivalent visible replacement; hover-only
  reveal of content.

## CSS-09 Motion (MUST)
- **Rule:** Every transition or animation uses the motion tokens (which collapse to 0
  for `prefers-reduced-motion: reduce`) or is wrapped in a reduced-motion query.
  Nothing flashes more than 3 times per second.
- **Avoid:** Auto-playing motion longer than 5 s without pause (WCAG 2.2.2).

## CSS-10 Fonts (MUST)
- **Rule:** Fonts are self-hosted `woff2` in `fonts/`, declared in `styles/fonts.css`
  with `font-display: swap`, and have a metric-matched fallback `@font-face` in the
  critical CSS (as `inter-fallback` in `global.css`). Fonts are never preloaded.
- **Why:** Adobe: fonts load after LCP; the fallback avoids CLS; preloading is
  "counterproductive".
- **Note:** Risk R-04: Inter is referenced but not shipped. Fixing it is a separate
  change.

## CSS-11 Responsive images (MUST)
- **Rule:** Images come from `createOptimizedPicture` or the delivered `<picture>`.
  Style with `width: 100%; height: auto;` or `aspect-ratio` + `object-fit: cover`.
- **Avoid:** CSS `background-image` for content images (no alt, no responsive
  renditions). Exceptions: decorative backgrounds, like the proxy section's image layer.

## CSS-12 Global CSS discipline (MUST)
- **Rule:** Only change `global.css` for design-system changes (tokens, default
  content) and page-level base behaviour, including root accessibility rules such as
  `scroll-padding-top` and focus styles. Only change `styles.css` for loading rules,
  layer order or aliases.
  Below-the-fold global rules go to `lazy-styles.css`.
- **Why:** Everything in `styles.css` and its imports is render-blocking (risk R-03).
- **Validate:** Measure the critical CSS size before and after (PERF-03).

## CSS-13 Browser support (SHOULD)
- **Rule:** Use features supported in the last two versions of evergreen browsers
  (Chrome, Edge, Firefox, Safari incl. iOS). Cascade layers, `:has()`, container
  queries, logical properties and range media queries are allowed. Check
  [Baseline](https://web.dev/baseline) for anything newer; provide a fallback that
  keeps content usable.

## CSS-14 No duplication (SHOULD)
- **Rule:** Before adding a rule, check `global.css` and `block-options.css`. Do not
  restyle default content inside blocks unless the design differs.
- **Avoid:** Copying token values; repeating the same declarations per breakpoint.
