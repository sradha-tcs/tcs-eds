# Edge Function checklist (`tcs-edge-function`)

Feature: `<name>`   Function: `<function-name>`   Branch: `feature/<topic>` (in `tcs-edge-function`, with approval)

References: `references/dynamic-edge-functions.md`, `references/html-stitching.md`.

## Before code
- [ ] Decision recorded (`static-dynamic-decision.md`): class 2 or 3.
- [ ] Prerequisites checked (`dynamic-edge-functions.md` section 8): production domain on Adobe Managed CDN, Edge Functions entitlement, configuration pipeline repository.
- [ ] Integration contract filled in (`html-stitching.md` section 3): insertion point, fallback, sources, cache policy, preview behaviour.
- [ ] Data source: owner, endpoint (HTTPS), auth method, rate limit, SLA, payload sample.

## Implementation
- [ ] Route in `config/cdn.yaml` guarded by `domain` + HTML-only path condition; boilerplate sample routes removed.
- [ ] Function and `origins:` in `config/edgeFunctions.yaml`; secrets as `${{NAME}}` references only; `configs` for non-secret settings.
- [ ] Source ids mapped in code; no URL from visitors or authors (`SEC-05`).
- [ ] Allowlisted forwarded headers; `GET`/`HEAD` only.
- [ ] Timeout on every upstream fetch; fallback on any failure; never 5xx for a failed source (`SEC-11`).
- [ ] Escaped output; `https:`/relative links only; no inline script/style.
- [ ] Markup = the block's delivered shape; heading level = context + 1; WCAG 2.2 AA (`references/accessibility.md` section 4).
- [ ] Cache: `CacheOverride('pass')` for the EDS origin, ttl for APIs; `Surrogate-Control` ≤ shortest source ttl; 60 s on fallback; merged `Surrogate-Key` + `listing-<id>`.
- [ ] Private routes: auth first, `private, no-store`, `Vary`, `noindex`, no `Surrogate-Key`, no personal data in logs/KV (`SEC-09`).
- [ ] Logging: method, path, status, duration only; `LOG_LEVEL` not `debug` in production.
- [ ] ≤ 32 backend requests per execution; parallel fetches; target < 100 ms function time.

## Frontend counterpart (`tcs-eds`)
- [ ] Block decorates composed markup when `data-ef-status="rendered"`, keeps fallback otherwise, never calls the API.
- [ ] Author hint in Universal Editor; block registered (`BLOCK_PATHS`) and governed.

## Validation
- [ ] `npm test` (counts); build size.
- [ ] Local run: composition, escaping, failure, passthrough, cache headers, private route, 405 (`references/testing.md` section 6).
- [ ] `templates/crawlability-checklist.md` against the local composition; production checks NOT RUN until deployed.
- [ ] No deploy, pipeline run, commit or push without approval (`CORE-12`).
