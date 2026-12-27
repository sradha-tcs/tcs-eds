# Security and reliability standards

Everything in this repository is served publicly to browsers (except what
`.hlxignore` excludes). Treat all code as public and all content, URLs and API data
as untrusted.

Docs: [Anatomy of a project](https://www.aem.live/developer/anatomy-of-a-project),
[Good practices](https://www.aem.live/docs/dev-collab-and-good-practices),
[OWASP XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).

## SEC-01 No unsafe HTML injection (MUST)
- **Rule:** Insert data with `textContent`, `setAttribute`, `append` of created
  elements. `innerHTML`, `outerHTML`, `insertAdjacentHTML` and
  `document.write` are allowed only for:
  - static, developer-written strings with no interpolated values;
  - same-origin `.plain.html` from this site (`loadFragment`, which is authored and
    rendered by AEM);
  - HTML sanitised with DOMPurify (`scripts/dompurify.min.js`, loaded with
    `loadScript`), as `editor-support.js` does.
- **Avoid:** Inserting query parameters, hash values, `localStorage`, JSON API values or
  third-party responses as HTML.

## SEC-02 URLs (MUST)
- **Rule:** Validate URLs built from content or input: parse with `new URL(value,
  window.location)` and allow only `http:`/`https:` (and `mailto:`/`tel:` where
  expected). Reject `javascript:` and `data:` URLs.
- **Rule:** `loadFragment` accepts only paths starting with `/` (not `//`); keep that
  check in any similar loader.
- **Rule:** Links opening a new tab use `rel="noopener noreferrer"` for third-party
  destinations.

## SEC-03 Content Security Policy (MUST)
- **Rule:** Keep the CSP meta in `head.html` and `404.html`
  (`script-src 'nonce-aem' 'strict-dynamic' …; base-uri 'self'; object-src 'none'`).
  Scripts loaded by already-trusted scripts (`loadScript`, dynamic `import()`) are
  allowed through `strict-dynamic`.
- **Avoid:** Removing or loosening the policy, inline event handlers, `eval`,
  `new Function`, string `setTimeout`.

## SEC-04 Secrets (MUST)
- **Rule:** No API keys, tokens, passwords or private endpoints in code, config,
  comments, commits or test files. Client-side code cannot keep secrets.
- **Do:** Use public, origin-restricted keys only where the vendor designs them for
  browsers (and document the restriction), or a server-side proxy outside this repo.

## SEC-05 Input validation (MUST)
- **Rule:** Validate and normalise values from authors and visitors before use (as
  `section-config.js` does with approved values and anchor rules). Unknown option
  values fall back to the default and log a warning; they never throw.

## SEC-06 Secure API usage (MUST)
- **Rule:** HTTPS only; check `resp.ok`; time out third-party calls; send no personal
  data in query strings; no credentials in `fetch` to third parties.

## SEC-07 Dependencies (MUST)
- **Rule:** Dev dependencies only (lint/build). Renovate (`.renovaterc.json`) keeps them
  updated; review its PRs. A vendored browser library records source, version,
  licence and size in the PR and is loaded lazily.
- **Avoid:** Loading libraries from public CDNs at runtime.

## SEC-08 Consent and privacy (MUST)
- **Rule:** Analytics, marketing and other non-essential tracking load only after
  consent (Adobe: consent check declines by default; martech in a separate module
  loaded after consent). No cookies or storage for tracking before consent.
- **Rule:** Strictly necessary code (navigation, forms, security) does not wait for
  consent.
- **Note:** No consent manager exists in the code yet. Adding martech requires one.

## SEC-09 Sensitive data (MUST)
- **Rule:** No personal data in logs (`console.*`), URLs, `localStorage` or RUM
  checkpoints. `sessionStorage` is used only for non-personal flags (`fonts-loaded`).

## SEC-10 Configuration and not-served files (MUST)
- **Rule:** Tooling, tests and docs must not be served: keep `.hlxignore` up to date
  when adding such files outside the already-ignored patterns (`.*`, `*.md`, `test/*`,
  `_*`, proxy tools and model files).
- **Rule:** Do not weaken existing controls (CSP, `.hlxignore`, DOMPurify use in the
  editor).

## SEC-11 Reliability (MUST)
- **Rule:** Fail soft: a block, fragment or third-party failure leaves the rest of the
  page working (ARCH-11). Header and footer must render even if their fragment fails
  (risks R-01, R-02).
