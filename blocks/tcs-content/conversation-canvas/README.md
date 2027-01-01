# Conversation Canvas

An "ask us" block: a title, a search bar for questions and quick actions. While the visitor
scrolls, the search bar floats at the bottom of the window, takes over each Canvas it passes
and docks on the footer Canvas (the floating journey). All the search bars on a page work
as one: the same question, the focus moving along, full width at the page header and on the
footer, a little narrower everywhere else.

- **Design:** Figma "TCS Design System V2", frame "Footer / Responsive" (node `8052:22849`),
  desktop 1440px.
- **Status:** desktop (1200px and up) is done. Tablet and mobile are the next step. Below 1200px
  the block already works with the same styles, but it isn't fine-tuned yet.
- **Group:** TCS Content (`blocks/tcs-content/conversation-canvas/`). It can be inserted in
  sections and in the Columns Container.

## Files

| File | What it does |
|---|---|
| `_conversation-canvas.json` | Universal Editor definitions (block + Conversation Canvas Button), models and filter |
| `conversation-canvas.js` | `decorate(block)`: reads the rows and builds the Canvas; exports `setConversationCanvasFilters()` |
| `canvas-search.js` | The search form: field, voice button, submit button |
| `canvas-prompts.js` | The prompts that slide in the empty field (one clock for all search bars) |
| `canvas-menu.js` | The site menu, built from `/query-index.json` |
| `canvas-controller.js` | The floating journey on the page (measures, applies classes) |
| `canvas-journey.js` | Pure: roles and journey state from the scroll position |
| `canvas-tone.js` | Pure: light or dark behind the floating bar |
| `canvas-config.js` | Pure: texts, field rules, menu tree, quick action look |
| `conversation-canvas.css` | Styles (sections 1 to 10, see the top of the file) |

The cell helpers shared with other blocks (`normalizeKey`, `isSafeUrl`, `textOf`, `hrefOf`,
`imageOf`, `imgOf`) are in `scripts/utils.js`.

The pure modules have unit tests in `test/blocks/tcs-content/conversation-canvas/`
(`node --test test/`).

## Content model

A key-value block: one row per field (`field name | value`), then one row per
**Conversation Canvas Button**.

### Content tab

| Field | Name | Type | Values / notes |
|---|---|---|---|
| Canvas Style | `classes` | select | Default (empty), Primary (sticky) `primary`, Secondary `secondary` |
| Floating journey | `classes_journey` | select | Floats and docks (empty), Stays in place `nofloat`. Not for Primary. |
| Quick actions | `classes_actions` | select | Auto (empty), Pills `action-pills`, Buttons `action-buttons`. Not for Primary. |
| Glow | `classes_glow` | select | Twin comets (empty), `glow-long-and-soft`, `glow-short-and-sharp`, `glow-four-lobes`, `glow-fat-head-comet`, `glow-wide-halo`, `glow-slow-breathing`, `glow-blue-only` |
| Pill hover | `classes_pillhover` | select | Glow (empty), Grey `pill-hover-grey`. Not for Primary. |
| Search bar state | `classes_searchstate` | select | Default state (empty), Focused state with glow animation `search-focus-glow`. Not for Primary. |
| BG Style | `bgStyle` | select | `default`, Dark (Primary) `dark`. Primary only. |
| BG Background Image | `backgroundImage` | image | Replaces the glows. Decorative (`alt=""`). |
| Icon, Icon Alt Text | `icon`, `iconAlt` | image, text | No alt text: the icon is decoration. |
| Eyebrow | `eyebrow` | text | |
| Title | `title` | text | Always a level 2 heading. At most 12 times its text size wide, in balanced lines, so "Let’s build the future together" is on 2 lines at every screen size (Figma). |
| Title Type | `titleSize` | select | Default (empty), Bigger Title `bigger`, Medium Title `medium`. Only the size changes. |
| Text | `text` | rich text | |
| Menu → Menu root path | `menuRootPath` | page | Empty: see "Site menu" |
| Menu → Menu depth | `menuDepth` | number | 1 (default) or more: how many page levels the menu lists |
| Navigation style | `classes_navstyle` | select | Pills (empty), Text links `text-links`. Primary only. |
| Search bar → water mark | `searchPlaceholder` | text | The first prompt in the field. It also names the field for screen readers. |
| Search bar → prompts | `searchPrompts` | text, several values | More prompts that slide in after the water mark. Empty: the 5 standard prompts (below). |
| Search bar → audio icon, alt text | `searchAudioIcon`, `searchAudioIconAlt` | image, text | Voice button icon and name (default "Search by voice") |
| Search bar → button icon type | `searchButtonStyle` | select | `primary` (default), `secondary`, `tertiary` |
| Search bar → button icon type hover text | `searchButtonTooltip` | text | Tooltip and name of the submit button (default "Submit") |
| Search bar → Search page | `searchPage` | page | Opened with `?q=<question>` |
| Search bar → button icon | `searchButtonIcon` | image | Replaces the arrow |

The **Additional properties** tab is the shared one (`models/_additional-properties.json`).
A block with **Hide block** (`hide-block`) is left out of the journey.

Three field names differ from the labels, to avoid Universal Editor's field-collapse suffixes
(Type, Text):
- `titleSize` (label "Title Type");
- `searchButtonStyle` ("Search bar button icon type");
- `searchButtonTooltip` ("… hover text").

### Conversation Canvas Button (item)

| Field | Name | Type | Values |
|---|---|---|---|
| Link | `link` | page | required |
| Text | `linkText` | text | required. For an icon button it is the name for screen readers. |
| Title | `linkTitle` | text | tooltip |
| Views | `buttonView` | select | `button` (default), `icon`, `link` |
| Type | `buttonVariant` | select | `primary` (default), `secondary`, `tertiary`. Shown for Button and Icon. |
| Icon | `buttonIcon` | select | `arrow-right`, `chevron-right`, `chevron-down`, `search`. Shown for Icon. |

- **How many:** at most 5 quick actions are shown.
- **Auto:** pills without arrows in `main`, and the authored buttons in the header and footer.
- **Bad links:** a link that isn't safe (e.g. `javascript:`) is left out.
- **In Universal Editor:** an item without a link shows as a hint, so authors can select it.

## Rendered DOM

Default and Secondary:

```html
<div class="conversation-canvas [secondary] block" data-canvas-role="header|section|footer">
  <div class="conversation-canvas-background [has-image]" aria-hidden="true">[picture]</div>
  <div class="conversation-canvas-intro">
    [img.conversation-canvas-intro-icon] [p.conversation-canvas-eyebrow]
    <h2 class="conversation-canvas-title [conversation-canvas-title-bigger|-medium]">…</h2>
    [div.conversation-canvas-text]
  </div>
  <div class="conversation-canvas-slot">               <!-- keeps the row's place -->
    <div class="conversation-canvas-row">              <!-- the part that floats -->
      <div class="conversation-canvas-backdrop" aria-hidden="true"></div>  <!-- blurs the page -->
      <div class="conversation-canvas-bar">
        <button class="conversation-canvas-menu-toggle" aria-expanded aria-controls>…</button>
        <form class="conversation-canvas-search" role="search" [action]>
          <label class="visually-hidden" for>…</label>
          <div class="conversation-canvas-input-area">
            <div class="conversation-canvas-field">
              <input class="conversation-canvas-input" type="search" name="q" placeholder>
              <span class="conversation-canvas-prompts" aria-hidden="true">
                <span class="conversation-canvas-prompt">Ask us about our services</span>
              </span>
            </div>
            <div class="conversation-canvas-controls">[voice button] <button type="submit">…</button></div>
          </div>
          <p class="conversation-canvas-status" role="status"></p>
        </form>
      </div>
      <nav class="conversation-canvas-nav" aria-label="Site menu">  <!-- under the bar -->
        <ul class="conversation-canvas-nav-list">
          <!-- main row: a round Home pill; a page's row: a round Back button -->
          <li><a class="conversation-canvas-pill conversation-canvas-nav-round" aria-label="Home">…</a></li>
          <li><a class="conversation-canvas-pill conversation-canvas-nav-link">Careers</a></li>
          <li>                                         <!-- a page with sub-pages (from level 2) -->
            <div class="conversation-canvas-pill conversation-canvas-nav-group">
              <a class="conversation-canvas-nav-group-link">Industries</a>
              <button class="conversation-canvas-nav-chevron" aria-label="Industries: sub-pages"
                      aria-expanded aria-controls>…</button>
            </div>
            <div class="conversation-canvas-nav-panel" id hidden>
              <ul aria-label="Industries: sub-pages" [class="conversation-canvas-nav-panel-columns"]>
                <li><a class="conversation-canvas-nav-panel-link">Banking …</a></li>
              </ul>
            </div>
          </li>
          <!-- last level: suggestion pills instead of pages -->
          <li><button class="conversation-canvas-pill conversation-canvas-nav-suggestion"
                      data-suggestion>"Case Studies"</button></li>
        </ul>
      </nav>
    </div>
  </div>
  [<ul class="conversation-canvas-filters" aria-label="Suggestions" hidden></ul>]  <!-- Secondary -->
  <ul class="conversation-canvas-actions" aria-label="Quick actions"><li><a class="conversation-canvas-pill">…</a></li></ul>
</div>
```

Primary: `div.conversation-canvas-dock > div.conversation-canvas-row` (the same row, without
the intro, background, suggestions and buttons).

## Behaviour

### Search

The submit goes, in this order, to:
1. an integration listening for `conversation-canvas:search`. The event bubbles, is cancelable
   and has `detail.question`. Calling `preventDefault()` takes over the question.
2. the Search page, with `?q=` (a normal form submit);
3. nobody: the visitor reads "Search isn't available yet".

An empty question shows "Please type a question first". The voice button shows only in
browsers that can recognise speech (Web Speech API).

### Search bar (Figma "Prompt input")

White, with a 2px grey border, an 11px background blur and a soft grey shade below it
(`--conversation-canvas-bar-shadow`, the block specification's `shadow-400`: 0 4px 4px -4px at
5% and 0 16px 32px -4px at 10% black; the Primary dock's bar has none). It is built like the
Figma frames, one box in the other:

| Figma frame | Element | Size | Padding |
|---|---|---|---|
| Prompt input | `form.conversation-canvas-search` | 599 × 72px | 12px |
| Input area CTA | `div.conversation-canvas-input-area` | 575 × 48px | 4px 12px |
| Search | `input.conversation-canvas-input` (in `div.conversation-canvas-field`, the same size) | 467 × 23px | 8px before the text |
| Controls | `div.conversation-canvas-controls` | 84 × 36px | 12px between the buttons |

Figma draws the border inside the frame, over the padding; an inset shadow does the same, so
the padding stays 12px (a CSS border would take 2px more). The
microphone and submit buttons are 36px circles with 16px icons (the microphone is Figma's
"Mic" icon, Size=16, node 7864:20182); the submit
button is grey (Figma "Inactive") while the field is empty.

### Rotating prompts

- **What:** every 3 seconds the hint in the empty field slides up and out (0.2s) and the next
  prompt slides up in from below (0.35s).
- **Which:** the water mark first, then the Search bar prompts. Without authored prompts, the
  5 standard ones (`DEFAULT_PROMPTS` in `canvas-config.js`):
  1. Ask us about transformational AI
  2. Ask us about our services
  3. Ask for a session with our experts
  4. Ask us how we can help your business
  5. Ask us a question

  Empty texts and repeats are left out (`promptList`).
- **One clock:** all the search bars on the page show the same prompt, so the floating bar and
  the Canvas it lands on never disagree.
- **Pause:** the prompts pause while the pointer is on a search bar, and while the visitor uses
  one (clicks or tabs into it). When they click or tab out of it, the prompts start again: the
  next one comes 3 seconds later. They don't move while the browser tab is in the background.
- **Hidden** as soon as the field holds a question.
- **Reduced motion:** no rotation; the first prompt stays.

### Site menu

- **Desktop only:** the menu button shows from 1200px.
- **Toggle:** it opens the menu: one row of pills 40px under the search bar (Figma TCS
  Design System V2, "Navigation", node 11:90). The hamburger turns into an X. The button has
  no hover effect: it stays blue on hover and click (the keyboard focus ring still shows).
  `aria-expanded` gives the state.
- **Pills:** the same pills as the quick actions (40% white glass, glow on hover, Grey hover
  option), 47px high as in Figma ("Prompt pill"). The row starts with a round Home pill
  (47 × 47px, the Menu root page), named "Home".
- **Where it opens:** in the page, the row lies over what follows the bar. A floating bar and
  the Primary dock sit on the window bottom, so the bar moves up to make room. When the bar
  is low in the window, the page scrolls just enough to show the pills.
- **Blurred page:** while the menu is open, a backdrop (`.conversation-canvas-backdrop`,
  decorative) covers the whole window, the header included. It lightens and blurs the page
  behind the bar and the menu (darkens it for a Primary Canvas with BG Style Dark).
- **Closing:** Escape (wherever the focus is), the menu button, a click on the blurred page,
  or moving the focus out of the bar and menu.
- **Glass:** the menu and quick-action pills (40% white) are see-through and blur what is
  behind them. The search bar is white (Figma "Prompt input"); only its dark variants (over a
  dark part of the page, BG Style Dark) are see-through.
- **Pages:** they come from `/query-index.json`, loaded the first time the menu opens (Primary
  loads it at once). Pages marked `noindex` and `/references/…` fragments are left out.
- **Order** (a TCS requirement, `MENU_ORDER` in `canvas-config.js`), whatever the order of
  the index:
  - level 1: What we do, Who we are, Insights, Careers, News & Events, Investors;
  - level 2: Industries, Services, Customers, Partnerships, Research & Innovation, Products;
  - deeper levels, and pages not in these lists (after the listed ones): alphabetical.

  A page is found by the last part of its path or by its title written the same way
  (`events`, `news-events` or "News & Events" all take the 5th place on level 1).
- **Names:** the page's title in the index (the Title of its page properties, indexed from
  `og:title` by `helix-query.yaml`), else the last part of its path written out
  (`who-we-are` → "Who we are"). A page gets its title in the index when it is published.
- **Empty root:** without a Menu root path, the menu starts at the top folder of the current
  page and steps down while a level has only one page (`/us` → `/us/en` → `/us/en/home`).
- **Levels:** Menu depth sets how many page levels the menu lists (1, 2, 3 or more). Level 1
  is the main row. The row shown depends on the page the visitor is on (`openingView` in
  `canvas-config.js`):

  | Current page | Row shown |
  |---|---|
  | Home, or a level 1 page without sub-pages | the main row (Home + level 1 pages) |
  | A level 1 page with sub-pages (What we do) | Back + its sub-pages (Industries, Services, …) |
  | A deeper page with sub-pages (Industries) | Back + the pages of its own level (Industries, Services, …) |
  | A page without sub-pages below level 1 (Cloud) | Back + the suggestion pills |

- **Chevrons:** the main row has none. From level 2, a page with sub-pages is a pill with a
  chevron: the name opens the page, the chevron opens a panel of its sub-pages.
- **Panel** (Figma menu panel): it opens above the pills when the pointer is on the pill or
  the panel, or with a click (or Enter) on the chevron. The pill turns blue, the chevron
  points up and the search bar is hidden behind the panel. Each sub-page is a link with an
  arrow and a line under it, in alphabetical order; from 7 sub-pages they are in 2 columns,
  read down the first column first. The panel closes 0.4s after the pointer leaves both, at
  once when the focus leaves it, with Escape (the focus goes back to the chevron), or with a
  second click on the chevron. An invisible strip joins the pill and the panel, so the
  pointer can cross the gap (1.4.13 Content on Hover or Focus).
- **Back:** a white round pill with a left arrow. It goes up one level at a time: from the
  suggestions to the row they came from, from a page's row to the row above, then to the main
  row. Its name says where it goes ("Back to What we do", "Back to the main menu").
- **Suggestions** (the last level): 3 pills, "Key Capabilities", "Case Studies" and
  "Pricing & Contact" (`MENU_SUGGESTIONS`, fixed texts from the block specification). A click
  puts the text in the search field (all search bars show it), closes the menu and puts the
  focus in the field, so the visitor can send it or change it.
- **Closing the menu** goes back to the row of the current page.
- **Current page:** `aria-current="page"`. A section holding the current page gets
  `aria-current="true"`. Both show a dark, thicker outline.
- **Icons:** drawn from the Figma icon set (16px frames, 1.5px strokes): menu, close, arrow
  left/right, chevron down/right, search. Figma has no Home icon; `icons/home.svg` is drawn
  in the same style.
- **On AEM author:** links point to the author pages.

**Known limit:** in Universal Editor the author has no query index, so the menu shows
"No pages found".

### Suggestions (Secondary)

`setConversationCanvasFilters(block, tags)` fills the list:
- a tag is a string, or `{ label, href }`;
- a tag with a link opens it;
- a tag without one puts its text in the field;
- an empty array hides the list again.

### Floating journey

`canvas-controller.js` writes the state to `<html data-canvas-journey-state>`. The states are
`initial`, `floating`, `section-docked`, `floating-after-section`, `footer-docked` and `hidden`.
The state is worked out from the scroll position alone (`canvas-journey.js`), so jumps can't
leave a wrong state.

**Roles** (`data-canvas-role`) come from the placement:
- a Canvas in `<header>`, or the first Canvas in the opening section: `header`;
- the last non-Primary Canvas in `<footer>`: `footer`, the final stop;
- any other Canvas: `section`;
- Primary: `dock`.

A Canvas in a fragment (the header, or the footer's Conversation Canvas Page) registers
before the fragment is added to the page. The controller gives the roles again on its next
update, once every Canvas is in the page.

**Floats and docks:**
- The row floats once its slot has scrolled past the dock line
  (`window height − 24px − row height`).
- Each Canvas it passes takes over, so the floating bar shows that Canvas's settings. The
  bar touches down on the Canvas's slot at the dock line and floats on at once, as that
  Canvas: it never scrolls up with the page.
- It docks on the footer Canvas.
- The focus doesn't hold a bar in place: a bar the visitor clicked or is typing in floats
  along like any other.

**Stays in place** (`nofloat`): the row is a docking target but never floats itself. It
stays docked in the page until its slot leaves the top of the window.

**Primary:** the dock floats from the top of the page. It steps aside
(`.conversation-canvas-yielding`) while another row is docked on screen.

**Header Canvas:**
- It floats once the page scrolls it more than 2px (`AT_LINE`) past the dock line, or past its
  place in a short hero (the same rule as every bar that floats).

**Only from where it is authored:** no bar shows before its own place. Until the page
scrolls past a Canvas, its search bar and menu stay where they are authored, in the page
(a Canvas in the middle of the page is docked in its section). Only then does it float, past
the later Canvases, down to the footer Canvas, where it docks.

**On the way:**
- Only one search bar is in use at a time. The Canvas a floating bar is landing on hides its
  row (`.conversation-canvas-approaching`, `inert`).
- **One question:** a question typed in one field shows in every field (also from the voice
  button or a Suggestion), and a Canvas loaded later gets it too.
- **Focus follows:** when another bar takes over while the visitor is typing, the focus moves
  to that bar, with the cursor at the end, so typing goes on without a click.
- **Size** (`.conversation-canvas-compact`, `isCompact` in `canvas-journey.js`):
  - full width in its place at the page header (the hero) and on the footer;
  - 90% of the width while floating and on section Canvases
    (`--conversation-canvas-compact-width`; about 608px instead of 675px on desktop): only the
    field gets narrower, the height (72px) and the round buttons don't change;
  - back to full width while the visitor uses the bar (focus in it, or its menu open);
  - the Primary dock keeps its width.
- Moves glide for 380ms, from the place and the width the bar had; a width change alone
  takes 400ms. Reduced motion turns both off.
- Over a dark part of the page the floating bar turns dark: `data-background="light|dark"`
  (`canvas-tone.js`). A part is dark when its luminance is below 0.179 and its opacity is at
  least 0.5, or when a picture covers at least half of it.
- Without a footer Canvas, the floating bar is lifted above the visible footer
  (`--conversation-canvas-lift`). There is no lift when no footer shows (Hide Footer).

**Hidden** while the header sends `header:menu` with `detail.open: true`, and when only
"Stays in place" Canvases were passed.

**Left out of the journey:**
- Hide block;
- the page metadata `hide-canvas` (`true`);
- Canvases that aren't shown (a hidden tab or section);
- Universal Editor, where rows stay in place.

### Glow

- **Look:** "comets" of blue and yellow, both at 30% (`#0076DF` and `#F5A623`, tokens
  `--canvas-glow-blue` and `--canvas-glow-yellow` in `styles/global.css`), that travel round the
  bar or pill. They are a conic gradient on a `::before` layer a little bigger than the shape,
  blurred and turned by the registered `--conversation-canvas-glow-angle`. The layer's middle,
  exactly the bar or pill, is masked out, so the see-through bar and pills are never tinted.
- **Variants:** 8, with the block specification's values:

  | Glow | One turn | Blur | Spread | Strength | Comets |
  |---|---|---|---|---|---|
  | Twin comets (default) | 4.5s | 14px | 10px | 100% | two, on opposite sides |
  | Long and soft | 6s | 24px | 16px | 100% | one very long |
  | Short and Sharp | 4s | 6px | 4px | 100% | one short |
  | Four lobes | 5s, in 4 eased quarter turns | 14px | 10px | 100% | four: blue, yellow, blue, yellow |
  | Fat head comet | 6s | 16px | 12px | 100% | a fat head, a long thin tail |
  | Wide halo | 5s | 36px | 24px | 60% | one, very soft |
  | Slow breathing | 8s, fading 45% to 100% every 4s | 20px | 14px | 100% | one long |
  | Blue only | 4.5s | 14px | 10px | 100% | one blue |

- **When:** on hover on desktop (from 1200px, with a mouse), and on focus or tap below 1200px.
  "Focused state with glow animation" glows only on focus, on every screen size.
- **Pills:** they glow on hover unless Pill hover is Grey.
- **Reduced motion:** the glow shows but doesn't turn.

## Accessibility (WCAG 2.2 AA)

- **Landmarks and names:**
  - the form has `role="search"`;
  - the field has a `<label>` (the water mark);
  - the menu is a named `<nav>`;
  - the lists are named ("Quick actions", "Suggestions").
- **Buttons:**
  - icon buttons have names;
  - the voice button uses `aria-pressed`;
  - the menu button uses `aria-expanded` and `aria-controls`;
  - Home and Back are named ("Home", "Back to the main menu" or "Back to …");
  - a chevron is named "… : sub-pages" and uses `aria-expanded` and `aria-controls`; its panel
    is a list with the same name;
  - icons are `aria-hidden`.
- **Messages:** they are in a `role="status"` region, shown under the bar.
- **Focus (2.4.7 Focus Visible):** the global focus ring stays, and blue buttons get a dark ring.
  The search field's ring goes around the whole bar, for keyboard users only: a text field
  counts as `:focus-visible` even when clicked, so `canvas-search.js` remembers whether a
  click or tap or the Tab key last moved the focus. After a click or tap the bar gets
  `.conversation-canvas-pointer-focus` and no ring (the caret shows where the visitor is);
  Tab or Shift+Tab into the field shows the ring again. A bar the focus is handed to while
  scrolling follows the same rule.
- **Keyboard:** the order is the reading order: menu button, search field, voice, submit,
  then the pills under the bar. Enter or Space on a chevron opens its panel and Tab goes into
  it. Escape closes an open panel first (the focus goes back to the chevron), then closes the
  menu and puts the focus back on its button. Back moves the focus to the new row's first pill. Tabbing out of the bar closes the
  menu, so the focus never lands on the blurred page (2.4.11 Focus Not Obscured).
- **Contrast:** the bar is white (its dark variants 80% opaque), and the page behind an open
  menu is lightened (or darkened on dark), so text keeps its contrast.
- **Targets:** at least 36 × 36px, also on a compact bar.
- **Focus moving:** the focus moves only while the visitor is typing and scrolls to another
  bar, and lands on the same question in that bar, so the visitor keeps their place (3.2.1,
  3.2.2). Without it, the typing would go into a field that had scrolled out of sight.
- **Motion:** the glow runs only while hovered or focused; reduced motion is respected.
- **Rotating prompts (2.2.2 Pause, Stop, Hide):** they pause on hover and while the visitor
  uses a search bar, and start again when they leave it; with reduced motion they don't move. The moving text is
  `aria-hidden`: screen readers hear the field's label and placeholder (the first prompt),
  which never change.

## AI crawlability

- **In the initial HTML:** the title, text and quick-action links are authored content, in the
  initial HTML (key-value rows), and are readable without JavaScript.
- **Built by JavaScript:** the search form, the site menu (a copy of the site navigation,
  already in the sitemap) and the journey. The authored prompts are in the initial HTML.
- **Answers:** AI answers for questions will come from an Edge Function (in
  `tcs-edge-function`, not in this repository) through the `conversation-canvas:search` event
  or the Search page.

## Design tokens added

These are in `styles/global.css`:
- `--canvas-glow-blue`, `--canvas-glow-yellow`, `--canvas-pill-hover-grey`: from the block
  specification;
- desktop values for `--letter-spacing-display-1` (-1.92px) and `--footer-prompt-max-width`
  (675px), from the Figma desktop mode. They were missing, so desktop used the mobile and
  tablet values.

The specification's `--black-400` and `--grey-300` (Dark Primary) aren't in the design system.
`--color-grey-900` (bar) and `--color-grey-400` (outline) are used instead.

## Test locally

On the local preview, add a Conversation Canvas to a page. For the floating journey, add a
second Canvas lower on the page and one in the footer. Check at 1440px:
- the spacing against Figma: 120px top, 80px title to bar, 72px bar, 40px bar to pills;
- the menu (open, Escape, outside click, a click on the blurred page, tabbing out);
- the menu levels (Menu depth 3): Home, What we do, Industries and a page without sub-pages
  each open the right row; hover a pill with a chevron to open its panel; Back steps up one
  level; a suggestion fills the search field;
- the page behind the open menu is blurred, the header included;
- hover glow on the bar and the pills;
- the prompts: they slide up every 3 seconds, pause under the pointer, stop after a click in
  a search bar;
- the journey states while scrolling;
- type in the header bar, scroll down: the bar floats with the question, the section and
  footer bars hold the same question and take the focus;
- the width: full at the header and footer, a little narrower while floating, full again on
  a click; the height always 72px.
