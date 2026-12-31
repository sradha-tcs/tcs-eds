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

The look matches the Canvas in the footer of the TCS reference page
(`main--tcs-corp--sradha-tcs.aem.live/language-master/en/curated-design-pages/home`), which
follows Figma "TCS Design System V2": frame `8052:22482` (desktop, 1440px) and frame
`8525:22170` (tablet, 1024px). The footer strip below the Canvas is not part of this block.

| Part | Mobile | Tablet (≥ 600px) | Desktop (≥ 1200px) |
| --- | --- | --- | --- |
| Panel height (minimum) | 800px | 800px | 1000px |
| Inset (top / sides) | 56 / 16px | 96 / 24px | 120 / 80px |
| Title | 52px, 2 lines max 354px | 80px, max 580px | 96px, max 984px |
| Gap between title, search bar and pills | 64px | 64px | 80px |
| Search field | 299 × 72px, 10px gaps | 600 × 72px, 16px gaps | 599 × 72px, 16px gaps |
| Text in the field | 16px Medium | 16px Light | 16px Light |
| Menu button | hidden | hidden | 59px, 17px before the field |
| Pills | 50px high, 16px text, may wrap | 50px high, 14px text, one line | 53px high, 16px text, one line |

- Title: regular weight, line height 1.1, letter spacing -4%, colour #1e2222.
- Search field: 60% white glass with a 16px blur, a 2px border (black at 80%), a soft
  shadow below it; 36px microphone and submit buttons with 16px icons. The submit button
  is grey (#e8e8e8, arrow #5a5a5a) until a question is typed, then blue (#216ac3).
- Menu button: blue (#216ac3) with a white **hamburger** icon; while the menu is open it
  turns a lighter blue (#4e84ff) and shows a cross.
- Pills: 1px #767676 border, 40% white, #303030 text (Medium); hover and focus: white with
  black text and the glow. On wide tablets (768–1199px) the fifth pill sits centred on a
  line of its own.
- Background: white with a blue and a yellow light at 30% along the bottom edge
  (Secondary: the other way round).
- **Put the Canvas in a section with Content Width "Full Width"**, as on the reference
  page. A Fixed Width section adds its own side padding to the block's inset.

### Colours outside the design system

The reference uses nine colours that have no token in `styles/global.css` yet. They are
named once, at the top of `conversation-canvas.css`, and used by name everywhere else
(a documented exception to CORE-09, agreed for this block):

| Setting | Value | Used for |
| --- | --- | --- |
| `--conversation-canvas-brand` | #216ac3 | Menu button; submit button with a question |
| `--conversation-canvas-brand-open` | #4e84ff | Menu button while the menu is open |
| `--conversation-canvas-title-color` | #1e2222 | Title |
| `--conversation-canvas-pill-border` | #767676 | Pill and menu item borders |
| `--conversation-canvas-pill-text` | #303030 | Pill and menu item text |
| `--conversation-canvas-pill-grey` | #b2b2b2 | Pill hover "Grey" |
| `--conversation-canvas-control-surface` | #e8e8e8 | Submit button before a question is typed |
| `--conversation-canvas-control-icon` | #5a5a5a | Microphone; the waiting submit arrow |
| `--conversation-canvas-veil-dark` | rgb(29 29 29 / 70%) | The menu backdrop over a dark section |

When the design system adds tokens for them, replace the values in that one place.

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
`prefersReducedMotion`, `fetchQueryIndex`, `toSitePath`, `pageLink`), and from `scripts/scripts.js`: `isEditor`,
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
        <nav class="conversation-canvas-nav conversation-canvas-menu" data-view="root|level" hidden>
          <ul class="conversation-canvas-nav-list">
            <li><a class="conversation-canvas-nav-home"> or <button class="conversation-canvas-nav-back"></li>
            <li><a class="conversation-canvas-nav-item">…</a></li>
            <li class="conversation-canvas-nav-group">           <!-- a pill with sub-pages -->
              <a class="conversation-canvas-nav-item">…</a>
              <button class="conversation-canvas-nav-chevron" aria-expanded="false" aria-controls="…-panel">
            </li>
            <li><button class="conversation-canvas-nav-item conversation-canvas-nav-suggestion">"…"</button></li>
          </ul>
          <div class="conversation-canvas-nav-panel" id="…-panel" hidden><ul>…</ul></div>
        </nav>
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
- The index lists published paths (`/us/en/home/careers`). The Menu root path picked in
  Universal Editor is an author path (`/content/tcs-eds/us/en/home`), so it is converted
  first (`toSitePath`: the `/content/<site>` folder and `.html` are dropped). On AEM author
  the menu links go to the author pages (`pageLink`: `/content/tcs-eds/us/en/home/careers.html`);
  on the site they stay published paths.
- **How it looks:** a row of pills centred 37px below the bar, over a frosted backdrop
  that blurs the whole window (dark over a dark section). The quick actions make way. When
  the pills would leave the window (a floating bar), the bar moves up just enough.
- **Main sections (first level):** a Home button, then the sections listed in
  `canvas-labels.js` (`menuSections`), in that order and with those labels: What we do,
  Who We are, Insights, Careers, News & Events, Investors. A section is shown when its page,
  or any page below it, is in the index. Without any of them the root's pages are listed
  by title.
- **Other levels:** a Back button ("Back to X"; it never goes deeper than the main
  sections), then the pages of that level. The second level is ordered by
  `menuSecondLevelOrder` (Industries, Services, Products & Platforms, Customers,
  Partnerships, Research & Innovation), then by title.
- **Pills with sub-pages** (second level and below) have a chevron button
  (`aria-expanded`). It opens a panel above the pills with the sub-pages (two columns
  from seven pages), on hover with a mouse or on click; the pill turns blue and the
  chevron points up. While the panel is open, the bar is hidden behind it. Escape closes
  the panel (focus back to the chevron), a second Escape the menu.
- **Pages without sub-pages** show three suggested questions ("Key Capabilities", "Case
  Studies", "Pricing & Contact", `menuSuggestions`). A click puts the question in the
  search field, ready to send, and closes the menu.
- **Where it opens** (`openingLevel`): the home page, or a page outside the tree, on the
  main sections; a main section on its pages; a deeper page with sub-pages on its own
  level, marked between its siblings; any other page on its suggestions. The current page
  has `aria-current="page"`, its section `aria-current="true"` and a blue border.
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
  buttons, 59 × 59 px for the menu button, 50px (53px on desktop) high for the pills.
- Contrast (WCAG 1.4.3 / 1.4.11): pill text #303030 and the pill border #767676 on white
  pass; the white hamburger on #216ac3 and #4e84ff, and the submit icons, pass 3:1.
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
- The menu's main sections, the second-level order and the suggested questions follow
  the reference page; they are English lists in `canvas-labels.js`, matched by page name
  (so `events` and `news-and-events` both stand for News & Events).
- The blue of an open pill, and of panel links on hover, is #216ac3 instead of the
  reference's #4e84ff: white or blue text needs 4.5:1 contrast (WCAG 1.4.3), and #4e84ff
  gives only 3.5:1. The #4e84ff blue stays for borders and the open menu button.
- A first-level page without sub-pages shows the suggestions too (the reference shows only
  the Back button there).
- Scroll padding is set on `<html>` directly instead of through a CSS variable.
- Menu button and navigation are desktop only.
- Reference values without a design token are named settings at the top of the CSS:
  the nine colours above, the title letter spacing (-4%; the global token is -1px), the
  59px menu button and the 17px gap before the field.
- One extra width, 48rem (768px), is used for a single rule: the fifth pill on a line of
  its own on wide tablets, as on the reference page.
- The reference shows at most five quick actions; this block shows every authored one.

## Follow-ups

- **Query index title:** `/query-index.json` has no `title` column today, so menu labels
  come from the page name with a capital first letter (`what-we-do` → "What we do").
  Add `title` to `helix-query.yaml` to use the page titles.
- **Localisation:** the texts in `canvas-labels.js` are English; move them to
  placeholders per locale.
- **Answers page** (`canvas.html`), answers through an Edge Function (code supplied
  separately, not in this repo), header/footer Canvas hosting and the hide-canvas page
  property: later rounds.
