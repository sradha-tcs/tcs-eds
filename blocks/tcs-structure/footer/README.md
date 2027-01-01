# Footer

The site footer: the Conversation Canvas ("Let's build the future together"), the TCS and
TATA logos, the social media icons, the copyright and the footer links.

- **Design:** Figma "TCS Design System V2", "Footer / Responsive": desktop 1440px
  (node `8052:22849`), tablet 1024px (`8525:22170`), mobile 402px (`8888:11247`).
- **Group:** TCS Structure (`blocks/tcs-structure/footer/`). It can be inserted in sections
  and in the Columns Container.

## Files

| File | What it does |
|---|---|
| `_footer.json` | Universal Editor definitions (Footer, Footer Link, Footer Social Media), models and filter |
| `footer.js` | `decorate(block)`: reads the Footer rows and builds the footer |
| `footer-config.js` | Pure: field names, texts, `{year}`, the new-window toggle, link names |
| `footer.css` | Styles (sections 1 to 4, see the top of the file) |

`footer-config.js` has unit tests in `test/blocks/tcs-structure/footer/`. The cell helpers
it shares with the Conversation Canvas (`normalizeKey`, `isSafeUrl`, `textOf`, `hrefOf`,
`imageOf`, `imgOf`) are in `scripts/utils.js`, tested in `test/scripts/` (`node --test test/`).

## How the footer is loaded

1. `loadFooter()` (`scripts/scripts.js`, lazy phase) adds an empty Footer block to `<footer>`
   on every page.
2. The block loads the footer page: the page in the `footer` metadata, or
   `/references/footer-references/footer`.
3. It reads the **Footer** block on that page and builds the footer from its rows.
4. When "Conversation Canvas Page" is set, it loads that page as a fragment and shows it
   first. The Canvas in `<footer>` is the last stop of the floating journey (see the
   Conversation Canvas README).

Other cases:

- **The Footer on the footer page:** the footer page is loaded as a fragment, which is
  decorated before it is added to the page. That Footer is left as it is, so step 3 can read
  its rows (and the footer doesn't load itself again and again). Opened on its own, the
  footer page shows its Footer like any page.
- **A Footer authored in a page section** shows its own fields. When nothing is filled in,
  it shows the site footer.
- **A footer page without a Footer block** (the content authored before this block had
  fields) is shown as it is.

## Content model

A key-value block: one row per field (`field name | value`), then one row per
**Footer Link** and **Footer Social Media** item (Add → Footer Link / Footer Social Media).

The dialog has two tabs: **Content** (the fields below) and **Additional properties**.

### Footer

| Field | Name | Type | Shown | Notes |
|---|---|---|---|---|
| Footer Style | `classes` | select | always | Default (empty), Flyout `flyout` |
| Conversation Canvas Page | `conversationCanvasPath` | page | always | Optional. A page with a Conversation Canvas block, e.g. `/references/conversation-canvas`. Only pages of this site are loaded. |
| Copyright Text | `copyright` | rich text | always | e.g. `©TATA Consultancy Services {year}`. Every `{year}` becomes the current year. |
| Secondary Footer Links | `secondaryFooterLinks` | multifield | always | Each entry: Link Title `linkText`, Link Path `link`, Open in New Window `linkTarget`. Shown before the Footer Link items. |
| Social Media Links | `socialMediaLinks` | multifield | always | Each entry: Icon `iconImage`, Icon Alt Text `iconImageAlt`, Icon Link `iconLink`, Open in New Window `iconLinkTarget`. Shown before the Footer Social Media items. |
| TCS Logo | `tcsLogo` | image | Flyout | The logo at the left |
| TCS Logo Alt Text | `tcsLogoAlt` | text | Flyout | Empty: "Tata Consultancy Services" |
| TCS Logo Link | `tcsLogoLink` | page | Flyout | Optional, e.g. the Home page of the language |
| TATA Logo | `tataLogo` | image | Flyout | The logo at the right of the TCS logo |
| TATA Logo Alt Text | `tataLogoAlt` | text | Flyout | Empty: "Tata Group" |
| TATA Logo Link | `tataLogoLink` | page | Flyout | Optional |

The logos show only with the Flyout style. The Additional properties tab has the shared
block options (`models/_additional-properties.json`).

Universal Editor delivers a multifield's entries as a list when each entry is one element
(e.g. only a link), and one after another, separated by `<hr>`, when an entry has several
(e.g. a link and its toggle). The block reads both (`multifieldEntries`). Multifield
rendering is turned on for the project in `xwalk.json`.

### Footer Link

The same fields as a Secondary Footer Links entry, added as an item.

| Field | Name | Type | Notes |
|---|---|---|---|
| Link Title | `linkText` | text | e.g. Privacy Notice |
| Link Path | `link` | page or URL | |
| Open in New Window | `linkTarget` | toggle | Default off |

### Footer Social Media

The same fields as a Social Media Links entry, added as an item.

| Field | Name | Type | Notes |
|---|---|---|---|
| Icon | `iconImage` | image | Shown at 24 × 24 px |
| Icon Alt Text | `iconImageAlt` | text | The link's name, e.g. "TCS on LinkedIn". Empty: the site name (linkedin.com). |
| Icon Link | `iconLink` | page or URL | |
| Open in New Window | `iconLinkTarget` | toggle | Default off |

Field names that differ from the specification sheet: `tcsLogoAltText`, `tataLogoAltText`
and `iconAltText` would be "orphan collapsible field names" for Universal Editor (a name
ending in `Text` is merged into the field without it), so they are `tcsLogoAlt`,
`tataLogoAlt` and `iconImageAlt`. `iconLInkTarget` is `iconLinkTarget`, and the Social
Media Links multifield is `socialMediaLinks` (the sheet repeats `secondaryFooterLinks`).

Items with no title, icon or link, and links with an unsafe address (e.g. `javascript:`),
are not shown.

## Rendered DOM

```html
<div class="footer [flyout] block">
  <div class="footer-canvas">…the sections of the Conversation Canvas page…</div>
  <div class="footer-strip">
    <div class="footer-brand">
      <div class="footer-logos">                       <!-- Flyout only -->
        <a class="footer-logo footer-logo-tcs" href="/us/en/home"><picture><img alt="Tata Consultancy Services"></picture></a>
        <span class="footer-logo footer-logo-tata"><picture><img alt="Tata Group"></picture></span>
      </div>
      <ul class="footer-social" aria-label="Social media">
        <li><a href="https://www.linkedin.com/…" target="_blank" rel="noopener noreferrer">
          <picture><img alt="LinkedIn"></picture><span class="visually-hidden"> (opens in a new tab)</span>
        </a></li>
      </ul>
    </div>
    <div class="footer-legal">
      <div class="footer-copyright"><p>©TATA Consultancy Services 2027</p></div>
      <nav class="footer-links" aria-label="Footer"><ul><li><a href="…">Privacy Notice</a></li></ul></nav>
    </div>
  </div>
</div>
```

Parts with nothing authored are left out. The divider is the top border of `.footer-legal`
when `.footer-brand` is above it.

## Layout

| | Mobile (< 600px) | Tablet and desktop (600px and up) |
|---|---|---|
| Logos and icons | Logos, then the icons on their own row | Logos at the left, icons at the right |
| Copyright and links | Copyright, then the links on their own rows, at the left | Copyright at the left, links at the right (wrapping when needed) |

- **Padding:** the footer's padding holds the whole footer, the Conversation Canvas included
  (the Canvas's own padding is 0 in the footer):

  | | Mobile | Tablet | Desktop (1200px and up) |
  |---|---|---|---|
  | Top | 56px | 80px | 120px |
  | Left and right | 16px | 24px | 80px |
  | Bottom | 40px | 40px | 40px |

  Tokens: `--footer-top-inset`, `--padding-lr` and `--space-1000`.
- The strip is at most 1280px wide (Figma "ContentSlot") and centred.
- Figma "Flexible vertical space": from the Canvas quick actions to the logos 280px on
  mobile, 200px on tablet and 362.88px on desktop (40px + 282.88px + 40px, as in Figma). It is a fixed space, never tied to the
  window height: Universal Editor's frame grows with the page, so a window-tall footer made
  the page grow without end there.
- The Canvas and the strip are one Figma frame ("Footer"): the footer paints the white
  background and the glows behind both, so the Canvas panel in the footer is see-through and
  its own glows are hidden (an authored Canvas background image still shows).
- Glows (Figma "bg"): `::before` is the blue shape (720 × 514px, left 0, bottom −477px) and
  `::after` the yellow one (664 × 474px, right −160px, bottom −394px), both at 30% opacity
  with a 222px blur. The footer clips them (`overflow: clip`), so the page never scrolls
  sideways.
- Text: Body 3 (14px / 1.6). Copyright: Text/Section supporting. Links: Text/Secondary,
  the global hover colour and underline.

## Accessibility (WCAG 2.2 AA)

- `<footer>` is the page's content information landmark; the links are a navigation landmark
  named "Footer"; the icons are a list named "Social media".
- Every icon and logo link is named by its image's alt text (1.1.1, 2.4.4). Links that open
  a new tab say "(opens in a new tab)" to screen readers (3.2.5 advisory, 2.4.4).
- Icons are 24 × 24 px with 16px between them (2.5.8). Text links have 12px between rows.
- Keyboard: every link is a normal link in reading order, with the global focus ring
  (2.4.7, 2.4.11).
- Contrast: Text/Secondary (#626262) and Text/Section supporting (#525252) on white are
  above 4.5:1 (1.4.3).

## AI crawlability

The footer is built in the browser from the footer page, so it is not in the page's
initial HTML (gap G-12 in the knowledge base). The Edge Function can stitch the footer
page (`/references/footer-references/footer.plain.html`) into `<footer>`. The output is
plain semantic HTML: real `<a href>` links, `<nav>`, `<ul>` and images with alt text.

## Not in this step

- The country selector ("United Kingdom") in the Figma frames: it has no fields in the
  specification sheet yet.

## Testing

1. Fill in the Footer block on the footer page, with Footer Style Flyout, a Conversation
   Canvas Page, the copyright with `{year}`, seven Secondary Footer Links and four Social
   Media Links.
2. Open any page and scroll to the footer at 1440px, 1024px and 402px. Compare it with the
   three Figma frames.
3. Tab through the footer: logo link, icons, links, each with a focus ring.
4. With a screen reader, check the "Footer" navigation and the "Social media" list, and that
   new-tab links say so.
