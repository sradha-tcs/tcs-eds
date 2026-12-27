# HTML standards

In Edge Delivery, page HTML comes from AEM ("AEM renders semantic HTML that is needed
for ingestion by Edge Delivery Services"). Developers control: markup created by block
JS, `head.html`, `404.html`, and the content model (which decides what AEM renders).

Docs: [Markup reference](https://www.aem.live/developer/markup-reference),
[Anatomy of a project](https://www.aem.live/developer/anatomy-of-a-project),
[WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/).

## HTML-01 Landmarks and language (MUST)
- **Rule:** One `<header>`, one `<main>`, one `<footer>` (delivered by EDS). The header
  block renders `<nav id="nav">`; additional `<nav>` elements need an `aria-label`.
  `<html lang>` must match the page language.
- **Note:** `lang` is hard-coded to `en` (risk R-06). For new languages, derive it from
  the page path or metadata in `loadEager` rather than adding another hard-coded value.
- **Avoid:** `role="main"` on divs, landmarks inside blocks that duplicate page landmarks.

## HTML-02 Headings (MUST)
- **Rule:** One `h1` per page, authored as a Title component. Headings descend without
  skipping levels. Blocks keep authored heading levels; they never convert text to
  headings or change levels for styling.
- **Why:** WCAG 1.3.1, 2.4.6; SEO.
- **Do:** Style by class (`.teaser h2`), not by choosing a level.
- **Avoid:** Visual headings made of `<p><strong>`; empty headings.

## HTML-03 Links versus buttons (MUST)
- **Rule:** Navigation to a URL is an `<a href>`. An action on the page (toggle, open,
  submit) is a `<button type="button">`. Authored CTAs stay links (styled as
  `a.button`).
- **Avoid:** `<a href="#">` or `<div onclick>` for actions; `<button>` that navigates;
  links whose text is only "click here" or "read more" without context (2.4.4).
- **External links / new tabs:** if a link opens a new tab, say so in its text or an
  accessible label; add `rel="noopener"`.

## HTML-04 Images (MUST)
- **Rule:** Content images have meaningful `alt` from the model (`imageAlt`).
  Decorative images get `alt=""`. Use `<picture>` from `createOptimizedPicture`; keep
  `width`/`height`; `loading="lazy"` except the LCP image.
- **Avoid:** Text baked into images; `alt` repeating adjacent text; alt like "image".
- **Icons:** `:icon-name:` icons from `/icons` are decorative unless they are the only
  content of a control, in which case the control needs an accessible name.

## HTML-05 Lists and tables (MUST)
- **Rule:** Repeated items are `<ul>`/`<ol>` + `<li>`. Data tables have `<th>` with
  `scope` and a caption or heading; layout is never a table.
- **Do:** Convert block rows to `<ul><li>` when items are a collection (cards pattern),
  keeping instrumentation (`moveInstrumentation`).

## HTML-06 Use native elements before ARIA (MUST)
- **Rule:** Use `<button>`, `<a>`, `<details>/<summary>`, `<dialog>`, form elements.
  Add ARIA only for states and relationships HTML cannot express (`aria-expanded`,
  `aria-controls`, `aria-current`, `aria-live`).
- **Rule:** ARIA you add must be kept in sync in JS (for example `aria-expanded`
  toggled together with visibility).
- **Avoid:** `role="button"` on divs, `aria-label` on non-interactive elements,
  `aria-hidden="true"` on focusable elements, conflicting roles.
- **Note:** `404.html` uses `p.button-container`; global button styles target
  `p.button-wrapper` (risk R-08).

## HTML-07 Forms (MUST)
- **Rule:** Every field has a visible `<label for>`; groups use `<fieldset>`/`<legend>`;
  required fields are marked in text and with `required`; `autocomplete` on personal
  data fields (1.3.5). Errors are announced, describe the fix and are linked with
  `aria-describedby` (3.3.1, 3.3.3).
- **Avoid:** Placeholder as the only label; CAPTCHA or memory tests without an
  alternative (3.3.8); asking for the same data twice in one process (3.3.7).

## HTML-08 Generated markup (MUST)
- **Rule:** Markup created by JS is as semantic as authored markup: correct element,
  text content, accessible name. Build it with DOM APIs (`javascript-standards.md` JS-04).
- **Avoid:** Wrapper `div` soup; empty elements used for spacing.

## HTML-09 head.html and 404.html (MUST)
- **Rule:** `head.html` stays as it is today (CSP meta with `nonce-aem`, viewport,
  `aem.js`, `scripts.js`, `styles.css`). `404.html` keeps the same CSP and scripts.
- **Why:** Adobe: head.html "should remain largely unchanged from the boilerplate";
  martech there is "strongly advised against"; inline scripts and styles are "not
  advisable".
- **Avoid:** Adding `<link rel="preload">`, `preconnect`, `fetchpriority`, analytics or
  tag manager snippets.

## HTML-10 SEO metadata (SHOULD)
- **Rule:** Title, description and keywords come from page properties
  (`jcr:title`, `jcr:description`, `keywords` in the page model). Custom metadata is
  added to the page model (`blocks/tcs-proxy/proxy-page/`), not injected by JS.
- **Avoid:** Changing `document.title` or meta tags in JS; duplicate H1s for SEO.
