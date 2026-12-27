# Dynamic functionality and integrations

- **Rules:** `ARCH-01` (server-rendered content first), `ARCH-10` (third parties),
  `references/security.md` (coding standards).
- **Verified:** 2026-12-27 at `635bf3c` by searching all runtime code (`scripts/`,
  `blocks/`) for `fetch`, `loadScript`, `query-index`, `XMLHttpRequest` and external hosts.

## 1. What exists

| Capability | Status | Where |
|---|---|---|
| Fragment loading | **Exists.** `fetch(\`${path}.plain.html\`)` for same-site paths starting with `/` (not `//`). Media paths are rebased; the result is decorated with `decorateMain` and loaded with `loadSections`. Returns `null` when the path is invalid or the response isn't ok. | `blocks/tcs-containers/fragment/fragment.js` `loadFragment()`; used by the fragment block, header (`nav`) and footer |
| Page metadata | **Exists.** `getMetadata('nav')`, `getMetadata('footer')` override the nav and footer paths | `header.js`, `footer.js` |
| Editor sanitisation | **Exists, editor only.** `loadScript('/scripts/dompurify.min.js')` before applying Universal Editor patches | `scripts/editor-support.js` |
| Query index | **Configured, not consumed.** `helix-query.yaml` builds `/query-index.json` (all pages except `*.json`; `lastModified`, `robots`). `helix-sitemap.yaml` builds `/sitemap.xml` from it. No code reads `query-index.json`. | `helix-query.yaml`, `helix-sitemap.yaml` |
| Spreadsheet / JSON-driven content | **None.** | |
| External APIs | **None.** | |
| Edge Functions / workers | **None found** in this repository | |
| Adobe App Builder actions | **None found** in this repository | |
| Server-side rendering beyond EDS | **None.** AEM renders markup, EDS delivers it | |
| Martech, analytics, consent | **None.** `scripts/delayed.js` is empty; `head.html` has no third parties (`CORE-04`) | |
| Caching | Platform defaults only (EDS CDN). No client-side cache code. Fragments, nav and footer are fetched per page view. | |
| Error handling pattern | `loadBlock` catches block errors. `loadFragment` returns `null` on failure; the fragment block keeps its link, but the header and footer don't handle `null` (risk R-01). | |

## 2. Responsibilities

| Layer | Owns | Here |
|---|---|---|
| Frontend (this repo) | decoration, client fetches of public same-site resources, UI state | everything above |
| Edge (EDS) | rendering, indexing, sitemaps, CDN caching, CSP header (`head.html` meta with `move-to-http-header`) | configuration files only |
| Backend / application | APIs, secrets, personalisation, App Builder | **out of scope**: no backend repository may be changed from this repo (governance) |

Moving functionality between layers (for example, calling an API directly from the
browser instead of through an edge or backend proxy) needs an approved architecture
decision first.

## 3. Pattern for a future integration (follow the standards; not yet used here)

1. **Prefer authored content.** If the data can be a page, fragment or sheet in AEM, use
   that.
2. **Listing from the index:** `fetch('/query-index.json')` inside the block that needs
   it, lazily (not in the first section). Add properties to `helix-query.yaml` if needed
   (changing it affects indexing for the whole site; get team approval).
3. **External API:**
   - It must be public, CORS-enabled and keyless for the browser. Anything that needs a
     credential goes through a backend or edge proxy owned by another team. Never put
     keys in the client (`CORE-13`).
   - Call it from the block's `decorate`, after the visible content.
   - Use a timeout (`AbortController`), check `resp.ok`, and fall back to the authored
     content with a `console.warn` naming the block.
4. **Third-party script:** `loadScript()` in the block (lazy) or in `delayed.js` (after
   consent). Never in `head.html` (`ARCH-10`).
5. **Sanitise** any HTML from outside the page before inserting it (`security.md`).
6. **Document it:** the endpoint, its owner, failure behaviour and caching, in the block's
   JSDoc, the catalog notes and this file.
