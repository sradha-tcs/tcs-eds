# Conversation Canvas

An "ask us" panel: an optional icon, eyebrow, title and text, a search bar for visitors'
questions, and quick actions. When the visitor scrolls past it, the search bar floats at
the bottom of the window, then docks on the next Canvas further down the page (the
*journey*). The Primary (sticky) style is only a search bar with the site navigation,
floating from the top of the page.

- **Group:** `tcs-content` (`blocks/tcs-content/conversation-canvas/`)
- **Registered in:** `BLOCK_PATHS` in `scripts/scripts.js`
- **Insertable in:** the section and `columns-container` filters (appended at the end, in
  the same order as `blocks/tcs-proxy/shared/component-governance.json`)
- **Loading phase:** lazy (block JS and CSS), except when the Canvas is in the first
  section, where it loads with that section (eager)
- **Static:** all authored content is in the delivered HTML. No Edge Function is needed in
  this round (see [Follow-ups](#follow-ups) for the answers page).

## Design

Figma "TCS Design System V2": frame `8052:22482` (desktop, 1440px) and frame `8525:22170`
(tablet, 1024px). The footer strip in those frames is not part of this block.

| Part | Mobile | Tablet (≥ 600px) | Desktop (≥ 1200px) |
| --- | --- | --- | --- |
| Inset (top / sides) | 64 / 16px | 80 / 16px | 120 / 80px |
| Title (Display 1) | 44px | 64px, growing to 96px at 1024px wide | 96px |
| Title → search bar | 40px | 64px | 80px |
| Search bar → pills | 40px | 80px | 40px |
| Search field | 56px high | 72px high, max 599px | 72px high, max 599px |
| Menu button | hidden | hidden | 59px, 16px before the field |

- Search field: white, 2px Border/Strong, a 4px blue halo at 18%; 36px microphone and
  submit buttons (the submit button is grey until a question is typed).
- Pills: 12px / 32px padding, 1px Border/Strong, 40% white (Surface/Footer pill), Label 1.
- Background: white with a blue (Action/Primary) and a yellow (Yellow/500) light at 30%
  along the bottom edge (Secondary: the other way round).
- **Put the Canvas in a section with Content Width "Full Width"**, as in Figma. A
  Fixed Width section adds its own side padding to the block's inset.
- Mobile has no Figma frame; it uses the design system's mobile sizes.

## File map

| File | What it does | DOM |
| --- | --- | --- |
| `conversation-canvas.js` | `decorate(block)`: reads the rows and builds the panel | yes |
| `canvas-controller.js` | The floating journey on the page: measures, then applies the result of `resolveJourney` | yes |
| `canvas-search.js` | The search form: field, voice input, submit, validation message | yes |
| `canvas-nav.js` | The site navigation (drill-down list) built from the query index | yes |
| `canvas-journey.js` | Pure: roles, journey states and the allowed transitions | no |
| `canvas-tone.js` | Pure: light or dark tone behind a floating bar | no |
| `canvas-prompt.js` | Pure: checks a question before it is sent | no |
| `canvas-tree.js` | Pure: the menu tree from query index rows | no |
| `canvas-labels.js` | The English UI texts (one place, for localisation later) | no |
| `conversation-canvas.css` | Styles, built on the tokens in `styles/global.css` | – |
| `_conversation-canvas.json` | Universal Editor definitions, models and filter | – |

Shared helpers in `scripts/utils.js` (`isSafeUrl`, `localeRoot`, `uniqueId`,
`prefersReducedMotion`, `fetchQueryIndex`), and from `scripts/scripts.js`: `isEditor`,
`moveInstrumentation`, `decorateBlockAnchor` (the anchor field).

## Content model

A key-value block (`"key-value": true`), plus a list of button items (filter
`conversation-canvas` → `conversation-canvas-button`).

### Content tab

| Field | Type | Notes |
| --- | --- | --- |
| `classes` | select | Style: Default, Primary (sticky), Secondary |
| `classes_journey` | select | Floats and docks (default) or Stays in place (`nofloat`) |
| `classes_actions` | select | Quick actions: Auto, Pills, Buttons. Auto = pills in `main`, buttons elsewhere |
| `classes_glow` | select | 8 glow animations of the search bar border |
| `classes_pillhover` | select | Pill hover: Glow or Grey |
| `classes_searchstate` | select | Default or "Focused state with glow animation" |
| `bgStyle` | select | Default or Dark. Primary only; Dark adds `theme-dark` |
| `backgroundImage` | reference | Decorative background (alt is empty) |
| `icon`, `iconAlt` | reference, text | Icon above the title |
| `eyebrow` | text | Small line above the title |
| `title` | text | Always rendered as `h2` |
| `titleSize` | select | Default, Bigger, Medium |
| `text` | richtext | Kept as authored |
| `menuRootPath` | aem-content | Container *Menu*. Empty = the page's locale home (`/en`, `/de-de`, …) |
| `menuDepth` | select | 1, 2 or 3 levels (default 1) |
| `classes_navstyle` | select | Navigation look: Pills or Text links |
| `searchPlaceholder` | text | Container *Search bar*. Empty = rotating example questions |
| `searchAudioIcon`, `searchAudioIconAlt` | reference, text | Custom microphone icon and its name |
| `searchButtonStyle` | select | Primary, Secondary, Tertiary |
| `searchButtonLabel` | text | Accessible name of the submit button (default "Submit") |
| `searchPage` | aem-content | Results page; the question is sent as `?q=` |
| `searchButtonIcon` | reference | Custom submit icon |

### Additional tab (documented exception to UE-04)

The block uses the specification's own Additional tab, **not** the shared
`_additional-properties.json`, as decided for this block:

| Field | Values |
| --- | --- |
| `classes_anchor` | `anchor-<name>` (regex checked), handled by `decorateBlockAnchor` |
| `classes_hideblock` | Hides the block on the site; shown at 40 % opacity in Universal Editor |
| `classes_animation`, `classes_animationspeed`, `classes_animationtrigger` | `motion-*` content animation, speed, on load or on scroll |
| `classes_bganimation` | `bg-motion-*` background animation |
| `pl-*`, `pr-*`, `pt-*`, `pb-*`, `ml-*`, `mr-*`, `mt-*`, `mb-*` | 0 to 3000, mapped to `var(--space-N)` as inline logical properties (only inside `main`) |

### Button item (`conversation-canvas-button`)

| Field | Notes |
| --- | --- |
| `link`, `linkText`, `linkTitle` | The link. Unsafe schemes (`javascript:`, `data:`) are dropped |
| `buttonView` | Button, Icon, Link |
| `buttonVariant` | Primary, Secondary, Tertiary (not for Link) |
| `buttonIcon` | arrow-right, chevron-right, chevron-down, search (Icon only). The link text stays as the hidden accessible name |

An item without a link is not shown on the site. In Universal Editor it shows as a hint
("Not shown yet: add a link to this button.") so authors can select it.

## Rendered DOM (Default and Secondary)

```html
<div class="conversation-canvas block conversation-canvas-bg-default" data-canvas-role="header">
  <div class="conversation-canvas-background"><picture>…</picture></div>  <!-- optional -->
  <div class="conversation-canvas-content">
    <div class="conversation-canvas-intro">
      <div class="conversation-canvas-icon"><img alt="…"></div>
      <p class="conversation-canvas-eyebrow">…</p>
      <h2 class="conversation-canvas-title">…</h2>
      <div class="conversation-canvas-text">…</div>
    </div>
    <div class="conversation-canvas-search-slot">
      <div class="conversation-canvas-search">            <!-- this row floats -->
        <button class="conversation-canvas-menu-toggle" aria-expanded="false" aria-controls="…-menu">
        <nav class="conversation-canvas-nav conversation-canvas-menu" hidden>…</nav>
        <form class="conversation-canvas-search-form" role="search">
          <label class="conversation-canvas-visually-hidden" for="…-q">Ask us a question</label>
          <input type="search" name="q" id="…-q" aria-describedby="…-message">
          <button type="button" class="conversation-canvas-audio" aria-pressed="false">
          <button type="submit" class="button primary conversation-canvas-submit" disabled>
          <p class="conversation-canvas-message" id="…-message" aria-live="polite"></p>
        </form>
      </div>
    </div>
    <ul class="conversation-canvas-filters" hidden></ul>  <!-- Secondary only -->
    <ul class="conversation-canvas-actions conversation-canvas-pills"><li><a …></li></ul>
  </div>
</div>
```

Primary renders `div.conversation-canvas-dock` with the menu toggle (expanded), the
search form and the navigation, which is always visible on desktop.

## Behaviour

### Menu (site navigation)

- **Desktop only (≥ 75rem).** The menu button and the navigation are hidden on tablet and
  mobile, where the header's own menu is used.
- The tree comes from `/query-index.json` (loaded once per page, on first open). Pages
  with `robots: noindex` and pages whose parent isn't in the index are left out.
- Opens on the current branch (`openingLevel`); a page with sub-pages gets a "Show X
  pages" button; levels below the root get a "Back to X" button. Focus moves to the new
  level. The current page has `aria-current="page"`.
- Closes on Escape (focus back to the button), a click outside, focus leaving the bar and
  scrolling.

### Search

1. The submit button is disabled until something is typed.
2. Unclear input ("?", "aaaa") shows a hint in the live region, sets `aria-invalid` and
   keeps the focus in the field (`canvas-prompt.js`).
3. The form dispatches a cancelable, bubbling `conversation-canvas:search` event with
   `detail: { query }`. A script that answers calls `event.preventDefault()`: the fields
   are then cleared.
4. Not handled and a safe `searchPage` is set: `location.assign(searchPage?q=…)`.
5. Otherwise the message "Search isn't available yet." is shown.

The typed value is shared between all Canvas search bars on the page, so the floating
bar keeps what was typed in the docked one. Voice input uses the Web Speech API and the
button is hidden where the browser doesn't support it.

The placeholder rotates through example questions every 3 s **once** and then stops
(WCAG 2.2.2 Pause, Stop, Hide); it doesn't rotate with reduced motion.

### Journey states

`resolveJourney` (pure) works out the state from the scroll position only:

`initial → floating → section-docked → floating-after-section → … → footer-docked`,
plus `hidden` while something covers the page.

- Roles (`assignRoles`): the first Canvas in the opening section is the *header* stop;
  the last Canvas in the footer is the *footer* stop; the others are *section* stops.
  Primary has no role and always owns the floating bar.
- The controller sets `data-canvas-journey-state` on `<html>`, `data-canvas-role` on each
  block, `conversation-canvas-floating` and `-owner` on the floating one, makes the
  docked-away bars `inert`, and keeps the slot's height so nothing jumps (no CLS).
- `scroll-padding-bottom` on `<html>` keeps focused elements clear of the floating bar
  (WCAG 2.4.11 Focus Not Obscured).
- Without a footer Canvas, the floating bar is lifted above the page footer.
- Over dark sections and pictures, the floating bar switches to its dark glass
  (`data-background="dark"`, `canvas-tone.js`).
- While the boilerplate header's mobile menu is open, the floating bar is hidden
  (`--conversation-canvas-covered`). This uses the header's 56.25rem breakpoint, on
  purpose, to match the header menu.
- `Stays in place` (`nofloat`) Canvases are stops that never float.

### Hook for scripts

```js
import { setConversationCanvasFilters } from '/blocks/tcs-content/conversation-canvas/conversation-canvas.js';
setConversationCanvasFilters(block, [{ label: 'Cloud', href: '/en/cloud', active: true }]);
```

Fills the suggestion list of a Secondary Canvas (links, or toggle buttons without
`href`).

## Accessibility (WCAG 2.2 AA)

- Native controls only: `form[role=search]`, a labelled `input`, `button`s with names.
- Menu button: `aria-expanded`, `aria-controls`; Escape closes and returns focus.
- Live region for validation and status messages; `aria-invalid` on unclear input.
- Targets (WCAG 2.5.8, minimum 24 × 24 px): 36 × 36 px for the audio and submit
  buttons (Figma), 59 × 59 px for the menu button, 44px high for the pills.
- The field accepts up to 2000 characters (`maxlength`).
- Focus ring from `--color-focus-ring`, shown on the whole bar when the field has focus.
- Floating bars that aren't the owner are `inert`, so they can't be tabbed into twice.
- `prefers-reduced-motion`: no word reveal, no glows, no motion, no glide, no rotation.
- Title reveal is skipped for a title already in view on load (no delay for LCP).

## Performance

- No dependencies. The query index loads only when a menu opens (or on desktop for a
  Primary dock), never on page load.
- Scroll work is batched in `requestAnimationFrame`; a body `ResizeObserver` re-measures
  after 100 ms of quiet.
- Slots keep their height while the bar floats: no layout shift.

## Testing

Unit tests (Node test runner), run with `node --test test/`:

- `test/blocks/tcs-content/conversation-canvas/canvas-journey.test.mjs`: the 42 journey
  cases of the specification
- `canvas-tone.test.mjs`: the 12 tone cases
- `canvas-prompt.test.mjs`, `canvas-tree.test.mjs`
- `test/scripts/utils.test.mjs`: the shared helpers

Manual test page: author a page with a Default Canvas in the first section, filler
sections, a Secondary Canvas further down and one in the footer, then scroll the whole
page down and up on desktop, tablet and mobile. Check the states on `<html>`
(`data-canvas-journey-state`), keyboard use (Tab, Escape in the menu) and reduced motion.

## Adaptations from the specification

- TCS tokens and the 37.5rem / 75rem breakpoints instead of the source values; only the
  CSS that the global styles don't already give.
- Block lives in `tcs-content`; the header/footer hosting parts of the controller are left
  out in this round.
- Menu labels sort by title (`localeCompare`), not by a fixed English page list.
- Scroll padding is set on `<html>` directly instead of through a CSS variable.
- Menu button and navigation are desktop only.
- Figma values without a design token, kept as named settings at the top of the CSS:
  the halo colour (Figma rgb(70 115 219), drawn with Blue/400 at 18%), the title letter
  spacing (-1.92px = -0.02em; the global token is -1px) and the 59px menu button.
- The 17px gap between the menu button and the field in Figma uses the 16px token.

## Follow-ups

- **Query index title:** `/query-index.json` has no `title` column today, so menu labels
  fall back to the path segment. Add `title` to `helix-query.yaml`.
- **Localisation:** the texts in `canvas-labels.js` are English; move them to
  placeholders per locale.
- **Answers page** (`canvas.html`), answers through an Edge Function (code supplied
  separately, not in this repo), header/footer Canvas hosting and the hide-canvas page
  property: later rounds.
