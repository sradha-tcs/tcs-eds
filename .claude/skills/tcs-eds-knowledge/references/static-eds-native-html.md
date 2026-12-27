# Static content: EDS native HTML

- **Rules:** `ARCH-01`, `ARCH-12` (progressive enhancement), `HTML-01` to `HTML-10`,
  `A11Y-01`.
- **Verified:** 2026-12-27.
  - `curl` of `https://main--tcs-eds--sradha-tcs.aem.live/` (no JavaScript), and the same
    page in a browser with JavaScript disabled.
  - `main` at `1b4a531`.

## 1. What the server delivers (before any JavaScript)

Edge Delivery Services renders the authored page from AEM (`markup` content source) into
HTML. The home page response, abridged:

```html
<html>
<head>
  <title>AEM Boilerplate</title>
  <link rel="canonical" href="https://main--tcs-eds--sradha-tcs.aem.live/">
  <meta name="description" content="…"> <meta property="og:title" content="…"> …
  <!-- head.html: CSP meta, viewport, aem.js, scripts.js, styles.css -->
</head>
<body>
  <header></header>
  <main>
    <div data-contentwidth="fixed-width" data-stylemode="light" data-backgroundcolorlight="light-panel" …>
      <h1 id="lorem-ipsum">Lorem Ipsum</h1>
      <p>Neque porro quisquam …</p>
    </div>
    <div class="highlight" data-contentwidth="fixed-width" …> … </div>
  </main>
  <footer></footer>
</body>
</html>
```

- **Sections** are the top-level `main > div`. Section properties arrive as `data-*`
  attributes (Proxy Section) and the `style` value as classes (`highlight`). The Proxy
  Section's `decorateProxySections` turns them into classes at runtime
  (`section-development.md`).
- **Blocks** arrive as `<div class="<name> <option classes>">` with one `<div>` per row
  and one `<div>` per cell. `decorate(block)` reads them (`block-development.md`).
- **Default content** (text, titles, images, buttons) arrives as semantic elements, and
  headings get `id`s.
- Response headers on `*.aem.page` and `*.aem.live`: `x-robots-tag: noindex, nofollow`
  (by design: these hosts are never indexed). Only the production domain is indexable
  (`ai-crawlability.md`).

## 2. What exists only after JavaScript runs

Each item is verified with JavaScript disabled.

| Item | Why | Crawler impact | Status |
|---|---|---|---|
| `<html lang>` | set by `loadEager` (`document.documentElement.lang = 'en'`, `scripts/scripts.js`) | no language declared in raw HTML (`HTML-01`, WCAG 3.1.1 relies on JS) | gap G-11 |
| Header navigation | `loadHeader` fetches the nav fragment (`/references/header-references/nav`) client-side | **no navigation links** in the initial HTML; `<header></header>` is empty | gap G-12 |
| Footer | `loadFooter` fetches the footer fragment client-side | footer links absent | gap G-12 |
| Fragment block content | `loadFragment` fetches `<path>.plain.html` | content of fragments is absent; only the authored link remains | by design (`ARCH-09`); don't put indexable-only content in fragments |
| Block decoration, buttons, section classes | `decorateMain` | none: text and links are already present | fine |

**Consequence:** static content is crawlable as authored, but site-wide navigation isn't.
The supported fix is server-side composition of the nav and footer fragments, which is
Adobe's own reference example (`html-stitching.md` section 7). It needs the production CDN
(G-13).

## 3. Rules for static blocks (class 1)

1. **Content is authored, never fetched.** Every word a crawler must read is in the
   block's rows and cells. `decorate` adds classes and structure; it doesn't build content
   from JSON (`ARCH-01`).
2. **Keep authored nodes.** Move or wrap the delivered elements (`moveInstrumentation`
   when replacing them) instead of rebuilding the HTML from strings. Links must keep their
   `href`, images their `alt`.
3. **Semantic first.**
   - lists for repeated items (`HTML-05`);
   - headings that continue the page outline (`HTML-02`);
   - `<a href>` for navigation and `<button>` for actions (`HTML-06`).
4. **Interaction is an enhancement.** Tabs, accordions and carousels must expose all
   panels' content in the delivered HTML. JavaScript adds behaviour, ARIA state and
   keyboard support (`A11Y-03`). Hidden panels use attributes set by JavaScript, so the
   no-JavaScript view shows everything.
5. **Media:**
   - images use `createOptimizedPicture` with authored `alt`;
   - decorative background images (Proxy Section) carry no meaning (`css-design-system.md`
     section 5);
   - video loads on interaction or in view (`ARCH-10`), with a text alternative in the
     HTML.
6. **Validate** with `templates/crawlability-checklist.md`, section A.

## 4. Quick check

```bash
# text of the page as a crawler without JavaScript sees it
curl -s https://main--tcs-eds--sradha-tcs.aem.live/<path> | sed -n '/<main>/,/<\/main>/p'
# the source fragment the block decorates (what the code receives)
curl -s https://main--tcs-eds--sradha-tcs.aem.live/<path>.plain.html
```
