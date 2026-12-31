# Repository boundaries and the static/dynamic decision

- **Decision AD-01** (user, 2026-12-27; architecture prompt "Enterprise Agent Knowledge
  Base"):
  - static presentation code lives in `sradha-tcs/tcs-eds`;
  - dynamic, API-driven code lives in `sradha-tcs/tcs-edge-function`;
  - public content intended for indexing must be in the initial HTML of the published
    page.
- **Rules it builds on:** `ARCH-01` (server-rendered content first), `SEC-06` (secure API
  usage), `SEC-09` (sensitive data), `CORE-13` (no secrets in client code).
- **Verified:** 2026-12-27.
  - `tcs-eds` at `main` `1b4a531`.
  - `tcs-edge-function` at `main` `a84074d`, its only commit ("Initial commit").
- Paths in the edge-function repository are written as `tcs-edge-function/<path>`.

## 1. The two repositories

| | `sradha-tcs/tcs-eds` (this repository) | `sradha-tcs/tcs-edge-function` |
|---|---|---|
| Purpose | Static presentation of authored content | Dynamic functionality at the CDN edge |
| Runtime | Browser (vanilla ES modules), served by Edge Delivery Services | Fastly Compute (JavaScript compiled to WebAssembly) behind the Adobe Managed CDN |
| Owns | blocks, variations, Universal Editor models/definitions/filters, Proxy Section, CSS and tokens, responsive layout, semantic HTML decoration, progressive enhancement, accessibility of rendered UI | API calls, authentication to APIs, secrets, data aggregation and transformation, business logic, server-side HTML generation, composition into the page response, dynamic caching, API error handling |
| Deploys by | AEM Code Sync on push (GitHub app) | `aio aem edge-functions build` / `deploy <function-name>`; routing and stores through the Cloud Manager configuration pipeline (`config/cdn.yaml`, `config/edgeFunctions.yaml`) |
| Today | 9 components (see `component-catalog.md`) | **Unmodified Adobe AEM Edge Functions boilerplate**: sample routes `/`, `/hello-world`, `/weather` (`tcs-edge-function/src/index.js`), 2 unit tests. No TCS code, nothing deployed (NOT VERIFIED that any environment runs it) |

### Never mix them

- **No upstream API calls from block JavaScript** (`tcs-eds`), and no API credentials in
  any frontend file.
- **No static presentation components in `tcs-edge-function`.** It emits semantic HTML
  for data only. Block styling and behaviour stay in the block in `tcs-eds`.
- **Edge-generated HTML follows the block contract.** It uses the markup the `tcs-eds`
  block decorates (`html-stitching.md` section 3), so one block renders both authored and
  composed content.
- **Frontend JavaScript enhances; it is never the only source** of public, indexable
  business content.

## 2. Decision engine (run before writing any code)

Use `templates/static-dynamic-decision.md` and record the answer in the implementation
report.

| Class | Examples | Implementation | Repository |
|---|---|---|---|
| **1. Static content** | text, title, image, video, hero, cards, carousel, tabs, accordion, navigation, banners, authored sections | EDS native semantic HTML (`static-eds-native-html.md`); JavaScript only for interaction or progressive enhancement | `tcs-eds` only |
| **2. Dynamic public content** | API-driven card listings, service/product listings, news feeds, public search results meant to be indexed, live public data, directories, aggregated data from business systems | Edge Function fetches the data, generates semantic HTML and composes it into the published page response (`html-stitching.md`). The `tcs-eds` block decorates the result and shows the authored fallback when there is none | presentation in `tcs-eds`; data, HTML generation and composition in `tcs-edge-function` |
| **3. Dynamic private content** | signed-in user data, dashboards, account data, protected transactions | Edge Function route with authentication and authorization; `Cache-Control: private, no-store`; `X-Robots-Tag: noindex`; never composed into a publicly cached page (`dynamic-edge-functions.md` section 6) | `tcs-edge-function`, plus a `tcs-eds` block for the UI shell |

**Questions that decide the class:**

1. Can an author write it in Universal Editor? Then it is **static**, even if it changes
   often. Prefer authored content, a fragment or a spreadsheet over an API.
2. Does it come from a system other than AEM, and must it be readable by search and AI
   crawlers? Then it is **dynamic public** (class 2).
3. Does it depend on who the visitor is, or need sign-in? Then it is **dynamic private**
   (class 3). Crawlability doesn't apply; protection does.
4. Is it public, from another system, but **not** meant for indexing? Examples: a stock
   ticker widget, a form's lookup, an interactive calculator. Then it is still **class 2
   for credentials**: keyed APIs go through an Edge Function route that returns JSON or
   HTML. It may be called from the browser **through that route** after the visible
   content (`ARCH-11`), because indexability isn't required. Record why in the report.

### Alignment with the coding standards

`ARCH-01` lists "listings from `query-index.json`" and "search results" as exceptions that
may render client-side. Under AD-01, that exception applies only when the listed items
have their own crawlable canonical pages (in `sitemap.xml`) and the listing itself
doesn't need to be indexed.

- A site-search results page stays client-side.
- A listing whose text must be indexed on that page is class 2.

Recommended follow-up: align the `ARCH-01` wording in the coding standards Skill. That is
a separate change and needs approval.

## 3. Routing a request

| Request mentions | Classify as | First reference |
|---|---|---|
| new or changed block, variation, field, section, CSS | 1 | `block-development.md`, `block-variations.md` |
| "from the API", "live", "feed", "listing from <system>", "aggregated" | 2 | `html-stitching.md`, `dynamic-edge-functions.md` |
| "logged-in", "my account", "personalised", "dashboard" | 3 | `dynamic-edge-functions.md` section 6 |
| "crawlable", "SEO", "GEO", "AI search", "no JavaScript" | check all three | `ai-crawlability.md` |

## 4. What each repository must never contain

| `tcs-eds` must never contain | `tcs-edge-function` must never contain |
|---|---|
| API keys, tokens, client secrets, private endpoints | block CSS, design tokens, Universal Editor models |
| `fetch()` to third-party APIs for public business content | HTML that duplicates a block's presentation logic (classes for layout, inline styles) |
| Edge Function code (`fastly:*` imports) | secrets in code or in `fastly.toml` beyond local test values |
| private data embedded in pages | personal data in shared-cached responses or logs |

## 5. Decision AD-02: AEM Forms block (Proposed)

- **Status: Proposed** (2026-12-31, branch `feature/forms`; the user's request "create the form
  block under the blocks/tcs-content" with the prompt "build the Adaptive Forms (AEM Forms)
  block from scratch"). Not approved yet: it becomes Accepted only when the user approves it.
- **Decision:**
  - Forms are authored with AEM Forms for Edge Delivery Services (Adaptive Form,
    `blocks/tcs-content/form`), the user confirmed the AEM Forms licence.
  - The AEM Forms runtime (form.js, components, models, the rules engine in `rules/`) is
    vendored from `adobe-rnd/aem-boilerplate-forms` `172a99f`. That is an exception to "no new
    runtime dependencies": it loads only on pages with a form, and the rules engine runs in a
    worker. The vendored files are updated from the boilerplate, not edited by hand, except
    for edits marked `// site change:` / `// site addition:`. Lint and the function catalog
    leave them out.
  - A form with a **Submit URL** sends its data from the visitor's browser as a POST of JSON
    `{ formTitle, data }` (`tcs-submit.js`). This is a user-initiated submission to an
    authored endpoint (a site path or https only), not an upstream API call for public
    content, so it stays in `tcs-eds`. There are no secrets, no AEM publish host and no
    endpoint in code. Validation or enrichment that needs a secret belongs to an Edge
    Function or the receiving service.
  - The outcome is announced as a bubbling `form:result` event (`{ ok }` / `{ ok, reason }`).
    The site has no data layer, so nothing records it yet (user: "Event only"). Field
    values never reach the console or a data layer.
- **Rules it touches:** `ARCH-01` (fields are rendered client-side from the form JSON in the
  page; forms aren't indexable content), `SEC-05` (the Submit URL and link checks,
  `isSafeUrl`), `SEC-09` (no field values logged), `CORE-13` (no secrets).
- **Details:** `blocks/tcs-content/form/README.md`.
