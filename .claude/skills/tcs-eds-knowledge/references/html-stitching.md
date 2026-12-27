# Server-side HTML composition (stitching)

How dynamic public content (class 2, `repository-boundaries.md`) becomes part of the
**initial HTML** of a published Edge Delivery page.

- **Verified:** 2026-12-27.
  - **Mechanism:** Adobe's `edge-delivery-transformer` example
    (`adobe/aem-edge-functions-examples` at `62a3c07`) and the Experience League "AEM
    Edge Functions" page.
  - **Contract:** a local prototype run (validation D2). Code:
    `examples/edge-composition-prototype.md`.
  - **Not verified on a deployed environment:** this site has no production CDN yet
    (gap G-13).

## 1. The supported mechanism

An Edge Function can't inject into a page it doesn't serve. Returning HTML from a function
URL doesn't change the EDS page. The supported way is a **transformer proxy**:

```
Browser / crawler
   │  GET https://<production domain>/news
   ▼
Adobe Managed CDN ─ cache HIT? ──────────────────────────► cached composed page
   │ MISS: cdn.yaml originSelectors (domain + HTML paths only)
   ▼
Edge Function  (tcs-edge-function, Fastly Compute)
   1. fetch the page from https://main--tcs-eds--sradha-tcs.aem.live/news
      headers: X-BYO-CDN-Type, X-Push-Invalidation (origin then returns Surrogate-Key);
      CacheOverride('pass')
   2. find insertion points  <div class="dynamic-listing source-<id>">
   3. fetch approved data sources in parallel (timeout, secrets from SecretStore)
   4. render escaped semantic HTML
   5. stream the page through HTMLRewritingStream, filling the insertion points
   6. merge Surrogate-Key values, set the cache lifetime, return
   ▼
Adobe Managed CDN caches the composed page ─► Browser / crawler gets complete HTML
   ▼
Browser runs scripts.js: the tcs-eds block decorates the composed markup (no API call)
```

Adobe's own disclaimer applies: edge HTML assembly "is not a requirement for Adobe Edge
Delivery … only an informative reference". Use it only for class-2 content, never for
static content.

**Alternative, for whole pages generated from data** (for example one page per news item):
Edge Delivery's BYOM overlay with the `json2html` service (aem.live
`/developer/json2html`). It renders HTML at **preview** time from a JSON endpoint and a
Mustache template; the pages are then cached and invalidated like normal pages. It suits
detail pages. It doesn't suit a live listing on an authored page. It also changes the
content-source configuration, so it needs approval.

## 2. Where composition happens, and where it doesn't

| Surface | Composed? | What authors and testers see |
|---|---|---|
| Production domain via Adobe Managed CDN | **yes** | complete HTML |
| `*.aem.live` and `*.aem.page` | **no**: they bypass the Adobe Managed CDN rules | the authored fallback (and `noindex`) |
| Universal Editor (AEM author) | **no** | the authored fallback; the block shows an author hint |
| Local `aem up` preview | **no** | the authored fallback |
| `aio aem edge-functions serve` with the EDS origin as a backend | yes (test only) | complete HTML |

So the block in `tcs-eds` **must work without composition**:
- it shows the authored fallback content;
- it never calls the API itself.

## 3. Integration contract (one per dynamic block)

Copy this table into the block's README and fill in every row.
`templates/edge-function-checklist.md` checks it.

| Item | Contract (prototype values) |
|---|---|
| Source page / block | any page; block `dynamic-listing` in `blocks/tcs-content/dynamic-listing/` (not yet created) |
| Insertion point | the block element `div.dynamic-listing`; its first class is the block name, and the source id is the class `source-<id>` (a `classes_source` select in the block model, so authors pick from approved ids) |
| Authored fallback | the block's authored cells: an intro or a link to the canonical listing page. It stays when composition is absent or fails |
| Edge Function route | `cdn.yaml` origin selector on the production domain for HTML paths (`originalPath` matches `(/[^./]+|\.html|/)$`) → `edgefunction-<name>` |
| Request parameters | none from the visitor. The source id comes from the authored class; limits and heading level from `sources.js` |
| Input validation | approved source ids only (`SOURCES[id]`); ≤ 4 sources per page; unknown ids are left untouched |
| Output HTML | the block keeps its element and gets `data-ef-status="rendered"`. Children become `<div><div><ul><li><article><hN><a href>…</a></hN><p><time datetime>…</time></p><p>…</p></article></li>…</ul></div></div>`, the normal one-row, one-cell block shape the `decorate` function receives |
| Heading level | page context + 1 (an h1 page title gives h2). Configured per source, clamped to 2–6 |
| Content-Type | `text/html; charset=utf-8` (the origin's) |
| Error response | the page is always returned with the origin's status. A failed source sets `data-ef-status="fallback"`; origin non-200 or non-HTML is passed through untouched |
| Timeouts | per source (`timeoutMs`, 500–1500 ms) |
| Cache policy | see section 5 |
| Security | escaping; `https:`/relative links only; secrets from SecretStore; no visitor input upstream; no inline script or style (CSP) |
| Preview behaviour | fallback (section 2) |
| Published behaviour | composed on the production domain only |

## 4. Implementation pattern

`HTMLRewritingStream` handlers are **synchronous**, so the data must be ready before
streaming. The prototype therefore:

1. reads the origin page as text (EDS pages are small);
2. collects the insertion points with a scan of `class="dynamic-listing …"` attributes;
3. loads every source in parallel (`Promise.all` and a timeout);
4. pipes the text through the rewriter:
   `onElement('div.dynamic-listing', el => el.replaceChildren(html))`.

Pages without insertion points are returned without rewriting.

Full code: `examples/edge-composition-prototype.md`. Key excerpt:

```js
const rewriter = new HTMLRewritingStream().onElement(`div.${BLOCK_CLASS}`, (el) => {
  const id = (el.getAttribute('class') || '').split(/\s+/)
    .find((c) => c.startsWith('source-'))?.slice('source-'.length);
  const result = results[id];
  if (result && result.html) {
    el.replaceChildren(`<div><div>${result.html}</div></div>`);
    el.setAttribute('data-ef-status', 'rendered');
  } else {
    el.setAttribute('data-ef-status', 'fallback'); // authored content stays
  }
});
return new Response(new Response(html).body.pipeThrough(rewriter), { status: page.status, headers });
```

## 5. Caching and invalidation

| Layer | Rule | Why |
|---|---|---|
| Function → EDS origin | `CacheOverride('pass')` | Edge Delivery purges the CDN, not the function's fetch cache (Adobe example) |
| Function → API | `CacheOverride({ ttl })` per source | shields the API |
| Composed page at the CDN | `Surrogate-Control: max-age=<shortest source ttl>`; `max-age=60` when any source fell back; `Cache-Control: public, max-age=≤60, must-revalidate` | **found in validation D2:** the origin sends `surrogate-control: max-age=172800`. Copied unchanged, it would pin a 5-minute listing for 2 days |
| Cache keys | merge the origin's `Surrogate-Key` with `listing-<id>` | content publishes purge the page (push invalidation); a data change purges `listing-<id>` through the CDN Purge API, plus `purge-cache` for the fetch cache |
| Private routes | never composed; `private, no-store` | `dynamic-edge-functions.md` section 6 |

## 6. Frontend side (`tcs-eds`)

The block's `decorate(block)` must:
- decorate the composed list when `block.dataset.efStatus === 'rendered'`;
- otherwise keep the authored fallback;
- never `fetch` the API;
- in Universal Editor (the block carries `data-aue-resource` instrumentation), add a short
  author note that live data appears on the published site.

The note has to be text that screen readers announce. It isn't shown on publish.

Styles live in the block CSS. The edge HTML carries no classes for layout.

## 7. Applying it to header and footer (gap G-12)

Adobe's reference example stitches `/nav.plain.html` and `/footer.plain.html` into
`<header>` and `<footer>`. For this site the paths are `/references/header-references/nav`
and `/references/footer-references/footer` (`.plain.html`), or the page's `nav`/`footer`
metadata.

The header and footer blocks would then need to decorate pre-filled content instead of
fetching it. That is a `tcs-eds` change, to be agreed separately (it changes `loadHeader`
and `loadFooter` behaviour).

## 8. Failure modes

| Failure | Behaviour |
|---|---|
| Source timeout, HTTP error, invalid JSON | fallback kept; page cached 60 s; logged (no data) |
| Unknown or non-approved source id | ignored, fallback kept |
| Origin 404, redirect, non-HTML (assets) | returned unchanged |
| Function exception | `response.error()` 500 (boilerplate). **Improvement:** fall back to streaming the origin page unchanged |
| Edge Functions unavailable or not routed | CDN serves the origin page; the fallback is visible |
