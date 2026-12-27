# Accessibility standards (WCAG 2.2 Level AA)

Conformance target: **WCAG 2.2 Level A and AA** (W3C Recommendation, 12 December
2024). 4.1.1 Parsing is removed in 2.2.

Docs: [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
[Understanding WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/),
[ARIA Authoring Practices (APG)](https://www.w3.org/WAI/ARIA/apg/patterns/).

**Automated tools find only part of the issues. They are never proof of
conformance (CORE-06).** Every new or changed interactive component is verified
manually against the criteria below.

## A11Y-01 Success criteria that apply to code in this project

Content (alt text, link text, heading text) is the author's responsibility; code
must make it possible and must not break it.

| SC | Level | What code must do here |
|---|---|---|
| 1.1.1 Non-text Content | A | Render `imageAlt` as `alt`; decorative images `alt=""`; icon-only controls have names. |
| 1.2.x Media | A/AA | Video blocks support captions and transcripts from content; no autoplay with sound. |
| 1.3.1 Info and Relationships | A | Semantic elements, lists, headings, labels, table headers (`html-standards.md`). |
| 1.3.2 Meaningful Sequence | A | DOM order = reading order; CSS `order`/grid placement does not reorder meaning. |
| 1.3.4 Orientation | AA | No orientation lock. |
| 1.3.5 Identify Input Purpose | AA | `autocomplete` on personal-data fields. |
| 1.4.1 Use of Color | A | State and links not by colour alone (links in `main` are underlined in `global.css`). |
| 1.4.3 Contrast (Minimum) | AA | Text 4.5:1, large text 3:1, in every theme (`.theme-dark`, section Style Mode and Background Color, Highlight) and over images (use `--color-surface-image-overlay`). Background Color None is transparent and keeps light-mode text colours: check contrast against whatever shows through (page or parent background). |
| 1.4.4 Resize Text | AA | Works at 200 % text size (rem units, no fixed heights). |
| 1.4.10 Reflow | AA | No horizontal scroll at 320 CSS px (400 % zoom), except data tables and maps. |
| 1.4.11 Non-text Contrast | AA | Focus rings, input borders, icons that convey meaning: 3:1. |
| 1.4.12 Text Spacing | AA | No clipping when line-height 1.5, letter 0.12em, word 0.16em, paragraph 2em. |
| 1.4.13 Content on Hover or Focus | AA | Tooltips/menus opened on hover are dismissable (Esc), hoverable and persistent. |
| 2.1.1 Keyboard | A | Everything works with keyboard alone. |
| 2.1.2 No Keyboard Trap | A | Focus can always leave (except a modal dialog, which closes with Esc). |
| 2.2.2 Pause, Stop, Hide | A | Auto-moving content > 5 s (carousels, animations) has pause. Block animations run once; reduced motion skips them. |
| 2.3.1 Three Flashes | A | No flashing. |
| 2.4.1 Bypass Blocks | A | Skip link to `main` when the header has many links (not present today; add with the nav redesign). |
| 2.4.2 Page Titled | A | Title from page properties. |
| 2.4.3 Focus Order | A | Logical; menus and dialogs move focus in and back. |
| 2.4.4 Link Purpose | A | Generated links have meaningful text or `aria-label`. |
| 2.4.6 Headings and Labels | AA | Descriptive labels; headings not used for styling. |
| 2.4.7 Focus Visible | AA | Global `:focus-visible` ring; never removed. |
| **2.4.11 Focus Not Obscured (Minimum)** | AA (new) | The header is fixed below 900px and must not hide focused elements. Focus scrolling follows the scroll container's `scroll-padding-top`, so set it on the root from `--sticky-header-offset` (defined in `global.css`, equal to `--nav-height` when a header exists) — not present today (risk R-13). Block anchors use `scroll-margin-top` with `--nav-height`; headings use only 2.5rem (R-13). Sticky elements and cookie banners must not cover focus. |
| 2.5.1 Pointer Gestures | A | Swipe/pinch has a single-pointer alternative (buttons). |
| 2.5.2 Pointer Cancellation | A | Activate on `click`/up, not `pointerdown`. |
| 2.5.3 Label in Name | A | Accessible name contains the visible text. |
| **2.5.7 Dragging Movements** | AA (new) | Sliders, carousels, sortable lists have non-drag controls. |
| **2.5.8 Target Size (Minimum)** | AA (new) | Targets ≥ 24 × 24 CSS px or enough spacing (inline links exempt). |
| 3.1.1 Language of Page | A | `<html lang>` correct (risk R-06). |
| 3.1.2 Language of Parts | AA | Content in another language carries `lang`. |
| 3.2.1 / 3.2.2 On Focus / On Input | A | No context change on focus or on input without warning. |
| 3.2.3 / 3.2.4 Consistent Navigation / Identification | AA | Header/footer from shared fragments keep order and names. |
| **3.2.6 Consistent Help** | A (new) | Help links (contact, chat) stay in the same relative place across pages. |
| 3.3.1 / 3.3.3 Error Identification / Suggestion | A/AA | Form errors in text, with a fix. |
| 3.3.2 Labels or Instructions | A | Visible labels. |
| 3.3.4 Error Prevention | AA | Legal/financial submissions are reversible or confirmed. |
| **3.3.7 Redundant Entry** | A (new) | Don't ask twice in one process. |
| **3.3.8 Accessible Authentication (Minimum)** | AA (new) | No cognitive tests at login without alternative; allow paste and password managers. |
| 4.1.2 Name, Role, Value | A | Custom controls expose role, name, state (`aria-expanded`, `aria-pressed`, `aria-selected`). |
| 4.1.3 Status Messages | AA | Results counts, form success, "added to cart" announced via `role="status"`/`aria-live="polite"`. |

## A11Y-02 Keyboard and focus management (MUST)
- Tab order follows DOM order; never use positive `tabindex`.
- Opening a menu/dialog moves focus into it; closing returns focus to the trigger.
- Esc closes menus, dialogs and tooltips (the header does this on desktop and mobile).
- Focus is never lost to `<body>` when content is removed or replaced.

## A11Y-03 Component patterns (MUST follow the APG pattern)

| Component | Required |
|---|---|
| **Navigation menu** (header) | `<nav>`; toggle is a `<button>` with `aria-expanded` (on the button itself; today only `<nav>` has it, R-12) and `aria-controls`; dropdown triggers are buttons or focusable items with `aria-expanded`; Esc closes; focus-out closes; current page `aria-current="page"`; mobile menu locks body scroll and is fully keyboard reachable. |
| **Accordion** | Header contains a `<button aria-expanded aria-controls>`; or native `<details>/<summary>`. |
| **Tabs** | `role="tablist"`/`tab`/`tabpanel`, `aria-selected`, arrow-key navigation, one tab stop. Consider sections + auto-blocking for authoring (component model docs). |
| **Carousel** | Previous/next buttons with names; slide picker buttons with `aria-current` or `aria-selected`; no autoplay, or autoplay with pause/stop and pause on hover/focus; slides `role="group"` + `aria-roledescription="slide"` + label "n of m"; inactive slides not focusable; swipe has button alternative (2.5.1, 2.5.7). |
| **Dialog / modal** | Native `<dialog>` with `showModal()`; labelled by its heading; Esc closes; focus returns to the trigger; background inert. |
| **Disclosure / tooltip** | Trigger is a button; tooltip content reachable on focus, dismissable with Esc (1.4.13). |
| **Dynamic content** | Loading states and results announced with a live region; content inserted after the trigger in DOM order. |
| **Video / embed** | Accessible name (`title` on iframes); no autoplay with sound; controls keyboard-accessible. |

## A11Y-04 Universal Editor and authoring (MUST)
- Alt text fields (`imageAlt`) are present for every image field in a model.
- Heading level fields (`titleType`) let authors choose correct levels; blocks do not
  hard-code heading levels for authored headings.
- Link fields provide `linkTitle`/`linkText` so links can be descriptive.

## A11Y-05 Testing (MUST for every new or changed interactive component)

| Check | How | Report |
|---|---|---|
| Automated scan | Lighthouse Accessibility in Chrome DevTools, or axe DevTools browser extension, on the local preview and the branch preview | Score and any violations |
| Keyboard | Tab, Shift+Tab, Enter, Space, Esc, arrow keys through the component; check visible focus and no trap | Pass/fail per step |
| Screen reader | NVDA + Firefox/Chrome (Windows) or VoiceOver + Safari (macOS/iOS): names, roles, states, announcements | Pass/fail with SR used |
| Zoom / reflow | 200 % text, 400 % zoom, 320 px width | Pass/fail |
| Contrast | DevTools contrast checker in each theme | Ratios |
| Reduced motion | DevTools rendering: `prefers-reduced-motion: reduce` | Pass/fail |
| Target size | Inspect targets ≥ 24 × 24 px | Pass/fail |
| Focus not obscured | Tab with the mobile header open/closed and sticky elements present | Pass/fail |

Agents without a screen reader mark screen-reader testing **NOT RUN** and list it as a
required manual check. Report "no automated violations found", never "WCAG compliant".
