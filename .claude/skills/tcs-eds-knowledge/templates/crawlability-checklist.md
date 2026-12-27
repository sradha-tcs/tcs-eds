# Crawlability checklist

Page: `<path>`   Host tested: production / local composition / `*.aem.live` (no composition, `noindex`)

Procedure: `references/ai-crawlability.md` section 2. Test the **final page URL**, not the function URL.

## A. Raw HTML (`curl -sL <url>`)
- [ ] Representative static text is inside `<main>`.
- [ ] Representative dynamic text is inside `<main>` (class 2) and the block has `data-ef-status="rendered"`.
- [ ] One `h1`; no skipped heading levels in new markup.
- [ ] Links are `<a href>` with `https:` or relative URLs and descriptive text.
- [ ] Images have `alt` (or are decorative CSS backgrounds).
- [ ] No content only inside `<script>` or JSON.
- [ ] `<link rel="canonical">` on the production host (G-14 until then).
- [ ] `<html lang>` present (G-11: JavaScript only today).

## B. Headers (`curl -sI <url>`)
- [ ] 200 for pages, 404 for missing pages.
- [ ] No `x-robots-tag: noindex` on public production pages; `noindex` on private routes.
- [ ] `content-type: text/html; charset=utf-8`.
- [ ] Cache: `surrogate-key` includes the page and `listing-<id>` keys; `surrogate-control` ≤ shortest source ttl.

## C. Browser with JavaScript disabled
- [ ] Headings, list items, links and text of `main` match the raw HTML.
- [ ] Same at 375 px width.

## D. Failure and privacy
- [ ] With a source failing: 200, fallback text visible, `data-ef-status="fallback"`.
- [ ] Private route without credentials: 401/302, `private, no-store`, `noindex`; no private text on any public page.

## E. Site level (after any indexing change)
- [ ] `robots.txt` on the production host allows the public paths.
- [ ] `sitemap.xml` lists production URLs only (no `undefined` host, no `/references/` fragments; G-15).
