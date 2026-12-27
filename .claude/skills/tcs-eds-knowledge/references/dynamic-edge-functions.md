# Dynamic functionality: AEM Edge Functions

- **Rules:** decision AD-01 (`repository-boundaries.md`), `SEC-05` (input validation),
  `SEC-06` (secure API usage), `SEC-09` (sensitive data), `SEC-11` (reliability),
  `CORE-13`.
- **Verified:** 2026-12-27.
  - `tcs-edge-function` at `a84074d`.
  - Adobe sources: the Experience League page "AEM Edge Functions"
    (`/docs/experience-manager-cloud-service/content/implementing/developing/edge-functions`),
    aem.live "Building Integrations", and `adobe/aem-edge-functions-examples` at `62a3c07`.
  - A local run of a composition prototype (`html-stitching.md`, validation scenario D2).

## 1. Current state

| Item | State | Evidence |
|---|---|---|
| Frontend (`tcs-eds`) dynamic code | Only same-site fragment `fetch` (`blocks/tcs-containers/fragment/fragment.js`); editor-only DOMPurify. No API calls, App Builder, martech or spreadsheets. `helix-query.yaml` builds `/query-index.json`, which no code reads | code search for `fetch`, `loadScript`, `query-index` |
| `tcs-edge-function` | Unmodified Adobe boilerplate: one function `my-edge-function`, routes `/`, `/hello-world`, `/weather` | `tcs-edge-function/src/index.js`, `tcs-edge-function/config/edgeFunctions.yaml` |
| Deployment | **NOT VERIFIED.** No evidence that any environment has the function deployed or routed | no access to Cloud Manager |
| Production CDN for this site | **Not configured.** The site's CDN configuration doesn't exist (`admin.hlx.page/config/sradha-tcs/sites/tcs-eds/cdn.json` returned 404), so no production domain and no Adobe Managed CDN in front of `main--tcs-eds--sradha-tcs.aem.live` | site configuration read |
| Availability | Adobe: generally available for AEM Cloud Service (Experience League). aem.live still labels it "Early Access … public beta" for Adobe Managed CDN on top of the aem.live origin. **Confirm the entitlement for program `p220207` with Adobe** | both pages |

**So today no Edge Function can take part in page delivery.** The prerequisites are in
section 8 (gap G-13).

## 2. Platform facts (Adobe)

| Topic | Fact |
|---|---|
| Runtime | Fastly Compute, JavaScript (`@fastly/js-compute` `^4.4.0` in `tcs-edge-function/package.json`; 4.4.2 installed). Service worker style: `addEventListener('fetch', …)` |
| Where it runs | Between the Adobe CDN and the origin: `Browser → AEM CDN (cache) → Edge Function (fetch cache) → origin` |
| Limits | wasm ≤ 100 MB; 1 MB stack, 128 MB heap; 120 s wall time; may be stopped after 1 s of CPU; **average execution must stay under 100 ms**; **32 backend requests per execution**; up to 5 executions per licensed content request; default 1 function for AEM CS environments, **3 for Edge Delivery Services sites** |
| Function name | ≤ 30 characters, lowercase letters, digits and hyphens, starting with a letter |
| Stores | `config_default` (ConfigStore, max 500 entries, name 255 / value 8000 characters), `secret_default` (SecretStore; values reference Cloud Manager secrets `${{NAME}}`; immutable), `kv_default` (KV store with `kvs: true`; eventual consistency, 1 write/s per key, 25 MB per entry). Stores aren't provisioned on sandbox programs |
| Origins | Any origin by default; restrict with `origins:` in `edgeFunctions.yaml` and `fetch(req, { backend: '<name>' })` |
| HTML rewriting | `HTMLRewritingStream` from `fastly:html-rewriter` (`@fastly/js-compute` 3.35.0+; types checked in 4.4.2): CSS-selector `onElement` handlers with `getAttribute`, `setAttribute`, `replaceChildren`, `replaceWith`, `before`, `after`, `prepend`, `append`. **Handlers are synchronous**: fetch the data before streaming (`html-stitching.md` section 4) |

## 3. Repository layout (`tcs-edge-function`)

| Path | Role |
|---|---|
| `tcs-edge-function/src/index.js` | entry: `fetch` listener, route matching by `pathname` and method, try/catch → `response.error()`, `log()` |
| `tcs-edge-function/src/lib/config.js` | `SecretStoreManager.getSecret(key)`: reads the cloud format (all secrets as JSON under `secrets`), falls back to per-key lookup locally |
| `tcs-edge-function/src/lib/log.js` | `Logger('customerHttps')` plus `console.log`; `LOG_LEVEL` from ConfigStore; at `debug` it logs **all request headers** (cookies, Authorization): don't enable `debug` in production (`SEC-09`) |
| `tcs-edge-function/src/lib/response.js` | `notFound()` 404, `error()` 500 |
| `tcs-edge-function/src/weather.js` | sample: geolocation, SecretStore, outbound `fetch`, `Cache-Control` |
| `tcs-edge-function/config/edgeFunctions.yaml` | `kind: EdgeFunctions`, `data.functions: [{ name: my-edge-function }]`, optional `secrets`, `kvs` |
| `tcs-edge-function/config/cdn.yaml` | `originSelectors` → `selectAemOrigin` `edgefunction-my-edge-function` for `/weather` and `/hello-world`; a `requestTransformations` rule adding the client IP to the cache key |
| `tcs-edge-function/fastly.toml` | package manifest and **local** backends, config and secret stores (test values only) |
| `tcs-edge-function/test/response-test.js` | mocha, 2 tests (one is named "should return 503" but asserts 500) |

**Schema note (NOT VERIFIED):** the boilerplate uses `data.functions:`, while Adobe's newer
examples use `data.services:` in `edgeFunctions.yaml`. Check the current Experience League
schema before the first deployment.

## 4. Development workflow

| Step | Command | Notes |
|---|---|---|
| Setup | `npm install -g @adobe/aio-cli`; `aio plugins:install @adobe/aio-cli-plugin-aem-edge-functions`; `aio login`; `aio aem edge-functions setup` | needs the AEM Administrator product profile to deploy |
| Install | `npm install` | in `tcs-edge-function` |
| Unit tests | `npm test` (mocha) | stub `fastly:*` imports with `node:module` `registerHooks` (Adobe's pattern; Node 22.15+) |
| Local run | `aio aem edge-functions serve` → `http://127.0.0.1:7676` | uses Fastly's local runtime (Viceroy) and `fastly.toml` `[local_server]`. Equivalent without aio: `npx js-compute-runtime src/index.js bin/main.wasm` then `viceroy -C fastly.toml bin/main.wasm` (used in validation D2) |
| Build / deploy | `aio aem edge-functions build`; `aio aem edge-functions deploy <function-name>` | deploy only with approval (`CORE-12`) |
| Routing, stores, secrets | commit `config/*.yaml` to the Cloud Manager repository, run the configuration pipeline | which Cloud Manager repository and pipeline serve this program: **NOT VERIFIED** |
| Logs | `aio aem edge-functions tail-logs <function-name>`; log forwarding via `logForwarding.yaml` | |
| Purge | CDN: CDN Cache Purge API. Function fetch cache: `aio aem edge-functions purge-cache <function-name> -k <key>` or `purgeSurrogateKey()` | purge **both** when data changes |

## 5. Implementation standards

1. **Routes:**
   - Register them in `cdn.yaml` (`originSelectors`, guarded by `domain` and path
     conditions) and match them in `src/index.js`.
   - Route only HTML pages to a composition function; exclude assets. Adobe's example
     matches `originalPath` with `(/[^./]+|\.html|/)$`.
   - Remove the boilerplate `/`, `/hello-world` and `/weather` routes before routing real
     traffic.
2. **Request validation (`SEC-05`):**
   - Allow `GET`/`HEAD` only (405 otherwise).
   - Allowlist paths and query parameters, and clamp numeric parameters.
   - **Never let a request or authored content supply an upstream URL.** Map ids to
     approved sources in code (`html-stitching.md`, `sources.js`).
3. **APIs and authentication (`SEC-06`):**
   - HTTPS only. Named backends listed in `origins:`.
   - Credentials come from `SecretStoreManager.getSecret()`. They never go in code,
     `fastly.toml` (except local dummies) or logs.
   - Forward an allowlist of incoming headers only.
4. **Timeouts and failure (`SEC-11`):**
   - Wrap every upstream `fetch` in a timeout (`Promise.race`; the prototype uses
     500–1500 ms).
   - On error, timeout or non-2xx, keep the authored fallback and return the page anyway.
   - Never return a 5xx for a page because one data source failed.
5. **Data:**
   - Validate the JSON shape and cap the item count.
   - Aggregate with `Promise.all`, within the 32-backend-request budget.
6. **HTML generation:**
   - Escape every value (`& < > " '`). Allow `https:` and site-relative links only.
   - Emit semantic, WCAG 2.2 AA markup (`accessibility.md` section 4).
   - Emit no inline styles or scripts (CSP: `head.html` allows nonce scripts only).
7. **Caching:**
   - CDN cache: `Cache-Control`, `Surrogate-Control`, `Surrogate-Key` on the function's
     response.
   - Fetch cache: `CacheOverride` on outbound `fetch` (`'pass'` for the EDS origin, as in
     Adobe's example; a `ttl` for API data).
   - A composed page must not outlive its freshest data (`html-stitching.md` section 5).
8. **Logging:** log method, path, status and duration. Never log headers, tokens, cookies
   or personal data.
9. **Performance:** aim for p95 < 100 ms of function time (Adobe's average limit). Stream
   the response, and fetch sources in parallel.
10. **Security testing:**
    - unit tests for escaping and URL filtering;
    - an XSS payload in the API data;
    - a `javascript:` link;
    - an unknown source id;
    - an oversized response;
    - a private route without and with a token (validation D2).

## 6. Private content (class 3)

- **Separate routes** (for example `/my-account/*`). Private data is never composed into
  a public page URL.
- **Authenticate before any data call.** Use Adobe Managed CDN OIDC authenticators
  (`cdn.yaml` `authentication`; aem.live "Adobe Managed CDN Advanced Configuration") or
  token validation against the IdP's JWKS in the function.
- **Response headers:**
  - `Cache-Control: private, no-store`;
  - `Vary` on the credential;
  - `X-Robots-Tag: noindex, nofollow`;
  - **no `Surrogate-Key`**.
- **Never write personal data to the KV store or logs** (`SEC-09`, `SEC-08`).
- The `tcs-eds` block renders a public shell and a sign-in link. It fetches the private
  route after the visible content and shows a non-personal fallback on 401.

## 7. Testing in this knowledge base

`testing.md` section 6 lists the Edge Function checks.
`VALIDATION-REPORT.md` (validation D2) records a local run, against a mock origin and the
real `main--tcs-eds--sradha-tcs.aem.live` origin, of:
- composition;
- escaping;
- timeouts and fallbacks;
- cache headers;
- the private route.

## 8. Prerequisites before the first dynamic feature

| # | Prerequisite | Owner |
|---|---|---|
| 1 | Production domain on Adobe Managed CDN for this EDS site (Cloud Manager Edge Delivery site or proxy from `p220207-e2271469`), plus push invalidation (`cdn.json` `type: managed`) | platform / Adobe admin |
| 2 | Edge Functions entitlement and a configuration pipeline for that environment | Adobe admin |
| 3 | Decision on the Cloud Manager repository that holds `config/cdn.yaml` and `config/edgeFunctions.yaml` (the CDN config must merge with existing rules) | architect |
| 4 | API owner, endpoint, auth method, SLA and caching contract per data source | business system owner |
| 5 | Approval to create a development branch in `tcs-edge-function` | you |
