# AI crawlability (HTML-first)

- **Rules:**
  - decision AD-01 (`repository-boundaries.md`): public content intended for indexing is
    in the initial HTML;
  - `ARCH-01`, `HTML-01`, `HTML-02`, `HTML-04`, `HTML-10`.
- **Verified:** 2026-12-27 by requesting pages without JavaScript:
  - `curl` of `https://main--tcs-eds--sradha-tcs.aem.live/`, `/robots.txt` and
    `/sitemap.xml`;
  - a browser context with JavaScript disabled;
  - for dynamic content, the local composition prototype (validation D2).
- **Scope:** this makes content *accessible* to crawlers. It doesn't guarantee that any
  search engine or AI crawler indexes or uses it.

## 1. Requirements and current state

| # | Requirement | Static pages today | Dynamic content (class 2) | Gap |
|---|---|---|---|---|
| 1 | Public content in the initial HTML | **yes**: sections and default content are server-rendered | **yes** through composition, but **only on the production domain**, which doesn't exist yet | G-13 |
| 2 | No JavaScript needed for meaningful content | main content yes; **header nav and footer no** (loaded client-side) | yes (prototype) | G-12 |
| 3 | Semantic HTML | yes for authored content | `ul > li > article > hN/a/time/p` | |
| 4 | Heading hierarchy | **home page has two `h1`** (authored) | heading level = context + 1 (prototype fixed h1 → h3 to h2) | G-16 (content) |
| 5 | Links have valid `href` | authored links yes | `https:` and relative only; `javascript:` dropped (D2) | |
| 6 | Image `alt` | authored `imageAlt`; Proxy Section background images are decorative CSS | no images in the prototype | |
| 7 | Content not hidden in scripts | yes; no JSON data islands | yes | |
| 8 | Canonical URL | `<link rel="canonical">` points to `main--tcs-eds--sradha-tcs.aem.live` | composition keeps the origin's head | G-14 |
| 9 | robots.txt and robots meta | `*.aem.live`/`*.aem.page` send `x-robots-tag: noindex, nofollow` and a disallow-all `robots.txt` (by design). Production `robots.txt` isn't configured (no production host). `helix-query.yaml` indexes a `robots` meta | private routes `noindex` | G-13 |
| 10 | Correct HTTP status | EDS 200/404 (`404.html`) | origin status kept; 404 passed through | |
| 11 | Dynamic HTML escaped | n/a | yes (`<script>` and `onerror` payloads became text in D2) | |
| 12 | Structured data where appropriate | **none** (no JSON-LD) | not emitted by the prototype | G-17 |
| 13 | Accessible on mobile | responsive layout verified at 320–1600 px | list markup, no fixed widths | |
| 14 | Meaningful error fallback | n/a | authored fallback kept (D2) | |
| 15 | Private data never public | no private data on pages | private routes `private, no-store`, `noindex`, never composed (D2) | |

Other measured findings:
- `/sitemap.xml` lists `https://undefined/…` URLs, because no production host is
  configured. Commit `b1e9c29` added `origin: https://main--tcs-eds--sradha-tcs.aem.live`
  to `helix-sitemap.yaml`, but the `*.aem.page` sitemap still showed `https://undefined/`
  on 2026-12-27 (whether it needs regenerating is NOT VERIFIED). That origin is a `noindex`
  host: the production domain must replace it before launch.
- On 2026-12-27 `*.aem.live` answered `401` (`x-error: access-not-allowed`) for the home
  page and the sitemap, while `*.aem.page` still answered `200`. The reason (site
  authentication turned on?) is NOT VERIFIED. The Edge Function prototype fetches
  `aem.live`, so composition needs credentials or a public origin (G-23).
- The sitemap includes the nav and footer fragment pages (`/references/…`); fix it with an
  `exclude` in `helix-query.yaml` (G-15).
- The page title and description are boilerplate placeholders (content).

## 2. Validation procedure (mandatory for class 2; recommended for every page change)

Always test the **final published page URL**, never only the function URL.

1. **Raw HTML:**
   `curl -sL https://<production domain>/<path> -o page.html`. Confirm that
   representative dynamic text is in `page.html`, inside `<main>`.
2. **Headers:** `curl -sI https://<production domain>/<path>` must give:
   - status 200;
   - `content-type: text/html`;
   - no `x-robots-tag: noindex` on public pages;
   - a `surrogate-key` that includes `listing-<id>`.
3. **JavaScript disabled:**
   - Open the page in a browser context with `javaScriptEnabled: false` (Playwright) or
     with the browser's JavaScript off.
   - Check the headings, list items, links (`a[href]`) and text length of `main`.
   - The prototype check returned 3 list items and 2 safe links with no script.
4. **Structure:**
   - one `h1`, with no skipped heading levels inside the composed block;
   - `lang` on `<html>` (today set only by JavaScript, G-11);
   - canonical on the production host.
5. **Mobile:** repeat step 3 at 375 px width.
6. **Failure:**
   - Make a source fail (in a test environment, or with a stubbed backend locally).
   - The page must still return 200 with the authored fallback and
     `data-ef-status="fallback"`.
7. **Private:**
   - The private route without credentials returns 401/302 with
     `private, no-store` and `noindex`.
   - No private text appears in any public page.

Until gap G-13 is closed, steps 1–3 can run only against the local composition
(`aio aem edge-functions serve`, or Viceroy, with the EDS origin as a backend). Report the
production checks as **NOT RUN (no production domain)**.

## 3. Gaps (open)

| Id | Gap | Fix (separate, approved change) | Repository |
|---|---|---|---|
| G-11 | `<html lang>` only via JavaScript | set the language server-side. Options: an Edge Function rewrite of `<html>` (`setAttribute('lang', …)`), or Adobe-supported page metadata. **NOT VERIFIED** which EDS supports for xwalk | edge / config |
| G-12 | Header and footer not in the initial HTML | stitch the nav and footer fragments at the edge (`html-stitching.md` section 7), and make the header and footer blocks decorate pre-filled content | both |
| G-13 | No production domain or Adobe Managed CDN | `dynamic-edge-functions.md` section 8 | platform |
| G-14 | Canonical on `*.aem.live` | expected to follow the production host once configured; re-check after G-13 | config |
| G-15 | Sitemap host `undefined`; fragment pages listed | production host in the CDN and sitemap configuration; `exclude: '/references/**'` in `helix-query.yaml` (site-wide indexing change) | `tcs-eds` / config |
| G-16 | Two `h1` on the home page; placeholder title and description | content fix in AEM (authors) | content |
| G-17 | No structured data | decide the schema types (Organization, WebSite, BreadcrumbList, ItemList for listings). Not via `head.html` (`CORE-04`). An Edge Function can add JSON-LD for composed listings | architect |
