# JavaScript standards

Lint baseline: ESLint 8 with `airbnb-base`, `plugin:json/recommended`,
`plugin:xwalk/recommended` (`.eslintrc.js`). Project rule overrides: `.js` extension
required in imports, Unix line endings, parameter *properties* may be modified,
`xwalk/max-cells` 4 per block. Never change these to make code pass (CORE-10).

Docs: [Anatomy of a project](https://www.aem.live/developer/anatomy-of-a-project),
[Good practices, JavaScript](https://www.aem.live/docs/dev-collab-and-good-practices),
[Universal Editor blocks](https://www.aem.live/developer/universal-editor-blocks).

## JS-01 Block module shape (MUST)
- **Rule:** Each block exports one default `decorate(block)` (sync or async) and
  nothing it does not need to share.
- **Do:**
  ```js
  import { createOptimizedPicture } from '../../../scripts/aem.js';
  import { moveInstrumentation } from '../../../scripts/scripts.js';

  /**
   * Teaser: image, title, text, CTA. Options: dark.
   * @param {Element} block The block element
   */
  export default async function decorate(block) {
    const [imageRow, textRow] = block.children;
    if (!textRow) return; // missing content: leave authored markup as is
    // ...
  }
  ```
- **Avoid:** Side effects at module top level (listeners on `window`, fetches) other
  than constants and media query objects.

## JS-02 Modern, build-less ECMAScript (MUST)
- **Rule:** ES modules, `const`/`let`, arrow functions, destructuring, template
  literals, `async`/`await`, optional chaining and nullish coalescing. Only features
  supported by every browser that supports dynamic `import()`.
- **Avoid:** TypeScript, JSX, decorators, CommonJS in browser code, polyfills for
  evergreen features.
- **Exceptions:** Node tooling (`*.mjs`, `blocks/tcs-proxy/**/tools`) may use Node APIs.

## JS-03 Use the shared helpers (MUST)
| Need | Use |
|---|---|
| Responsive image | `createOptimizedPicture(src, alt, eager, breakpoints)` (`aem.js`) |
| Key-value config block | `readBlockConfig(block)` (`aem.js`) |
| Page metadata | `getMetadata(name)` (`aem.js`) |
| CSS / script on demand | `loadCSS(href)`, `loadScript(src, attrs)` (`aem.js`) |
| Class names from text | `toClassName()`, `toCamelCase()` (`aem.js`) |
| Fragment | `loadFragment(path)` (`blocks/tcs-containers/fragment/fragment.js`) |
| Keep UE attributes | `moveInstrumentation(from, to)` (`scripts/scripts.js`) |
| In the editor? | `document.querySelector('[data-aue-resource]')` (same test as `isEditor()` in `scripts.js`) |
- **Avoid:** Re-implementing these helpers inside blocks.

## JS-04 DOM manipulation (MUST)
- **Rule:** Prefer moving existing nodes and adding classes over re-creating markup.
  Build new elements with `document.createElement`, `textContent`, `append`,
  `replaceChildren`. Batch DOM writes; read layout before writing.
- **Why:** Keeps authored nodes (and their `data-aue-*` attributes), avoids XSS and
  layout thrashing.
- **Do:**
  ```js
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    moveInstrumentation(row, li);
    li.append(...row.children);
    ul.append(li);
  });
  block.replaceChildren(ul);
  ```
- **Avoid:** `innerHTML` with any authored, URL or API value (SEC-01); repeated
  `getComputedStyle`/`offsetHeight` reads interleaved with writes in loops.
- **Exceptions:** Static, developer-written markup strings with no interpolated data
  (like the header's hamburger button) may use `innerHTML`.

## JS-05 Events (MUST)
- **Rule:** One listener per purpose. Use event delegation on the block for repeated
  items. Remove listeners you add to `window`/`document` when no longer needed, or use
  `{ once: true }` / an `AbortController` signal.
- **Do:**
  ```js
  const controller = new AbortController();
  block.addEventListener('click', (e) => {
    const button = e.target.closest('button[aria-controls]');
    if (!button) return;
    toggle(button);
  });
  window.addEventListener('keydown', onEscape, { signal: controller.signal });
  // later: controller.abort();
  ```
- **Use** `{ passive: true }` for `scroll`, `touchstart`, `wheel`. Throttle resize work
  with `matchMedia` `change` events or `requestAnimationFrame`, not raw `resize`.
- **Avoid:** Adding the same listener on every call of a function that can run more
  than once (Universal Editor re-decorates blocks); inline `onclick`.

## JS-06 Asynchronous code and fetch (MUST)
- **Rule:** Every promise is awaited or has a `.catch`. Every `fetch` checks `resp.ok`.
  Use `AbortController` with a timeout for third-party requests.
- **Do:**
  ```js
  async function fetchJson(url) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('[teaser] fetch failed', url, e);
      return null;
    }
  }
  ```
- **Avoid:** `await` inside loops for independent requests (use `Promise.all`), fetches
  in the eager phase except the LCP block's own needs, polling.

## JS-07 Null-safe by default (MUST)
- **Rule:** Authors may omit any optional field, row or cell. Check before use.
- **Do:** `const picture = row?.querySelector('picture'); if (picture) { ... }`;
  `if (!fragment) return;` after `loadFragment`.
- **Avoid:** Chained property access on query results without a guard (R-01, R-02).
- **Validate:** Test the block with each optional field empty.

## JS-08 State, globals and memory (MUST)
- **Rule:** No new globals (`window.x`). Module-scoped state only when the module
  needs it; use `WeakMap`/`WeakSet` keyed by elements (as `proxy-section.js` does) so
  replaced elements can be collected. Disconnect observers when done.
- **Avoid:** Long-lived references to removed DOM nodes; intervals without cleanup.
- **Exceptions:** `window.hlx` (set by `aem.js`).

## JS-09 Idempotent decoration (MUST)
- **Rule:** Decoration must be safe to run on a block once and on a fresh copy of the
  block again (Universal Editor replaces and re-decorates blocks on every edit).
- **Do:** Guard with a class or `WeakSet`; never assume the block is decorated once
  per page view.

## JS-10 Performance in code (MUST)
- **Rule:** Do work only when needed: lazy-load heavy code with dynamic `import()` or
  `loadScript()` on interaction or visibility. Break long tasks (> 50 ms) with
  `await new Promise((r) => { setTimeout(r, 0); })` or `scheduler.yield()` where
  available. See `performance.md` for INP.
- **Avoid:** Heavy work in `decorate` of the first section's blocks; synchronous loops
  over large DOMs; layout reads in scroll handlers (use `IntersectionObserver`).

## JS-11 Readability (MUST)
- **Rule:** JSDoc on every exported function and on block `decorate` (purpose, options,
  expected rows). Named constants for magic numbers (see `ANIMATION_DURATION_MS` in
  `scripts.js`). Small functions with one job. Comments explain *why*, not *what*.
- **Rule:** User-facing strings (labels, aria-labels) come from content or placeholders
  where possible (Adobe good practices). Hard-coded English strings need a `TODO`
  referencing localisation only when no authored source exists yet.

## JS-12 Logging (SHOULD)
- **Rule:** `console.warn`/`console.error` with a `[block-name]` prefix for recoverable
  problems, behind `// eslint-disable-next-line no-console`. No `console.log` left in
  committed code.

## JS-13 Testable structure (SHOULD)
- **Rule:** Keep pure logic (parsing a config value, computing classes) in plain
  functions that take values and return values, exported for tests, separate from DOM
  wiring. `blocks/tcs-proxy/proxy-section/section-config.js` is the reference pattern.
- **Validate:** See `testing.md` TEST-05.
