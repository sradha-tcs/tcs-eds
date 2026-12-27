# Example: edge composition prototype (validated locally, not deployed)

This is the exact code run in validation D2 (`../../VALIDATION-REPORT.md`). It is
**documentation only**: it belongs in `sradha-tcs/tcs-edge-function`, on a development
branch, once you approve that. It must never be copied into `tcs-eds`. The contract it
implements is in `../html-stitching.md`.

- **Base:** `tcs-edge-function` at `a84074d` (the Adobe boilerplate), plus the files below.
- **Unchanged from the boilerplate:** `src/lib/config.js`, `src/lib/log.js`,
  `src/lib/response.js`.
- **Ran with:** `@fastly/js-compute` 4.4.2 (`npx js-compute-runtime src/index.js
  bin/main.wasm`), Viceroy 0.23.0, Node 26.
- **Not production-ready as is:**
  - replace the mock `127.0.0.1` sources with approved HTTPS APIs;
  - remove the `?live` switch;
  - replace the prototype token check with real IdP validation;
  - add `origins:` and `configs:` to `config/edgeFunctions.yaml`, and HTML-only routing to
    `config/cdn.yaml`.

## `src/compose.js`: Composition, rendering, cache policy, private route

```js
/// <reference types="@fastly/js-compute" />
// Prototype: server-side composition of public dynamic content into Edge Delivery pages.
// Contract: an authored block <div class="dynamic-listing source-<id>"> marks the insertion
// point. Its authored children are the fallback. The function fills it with semantic HTML.

import { CacheOverride } from 'fastly:cache-override';
import { HTMLRewritingStream } from 'fastly:html-rewriter';
import { SOURCES } from './sources.js';

export const BLOCK_CLASS = 'dynamic-listing';
const FORWARDED = ['X-Forwarded-Host', 'User-Agent', 'X-AEM-Request-ID'];
const MAX_SOURCES_PER_PAGE = 4; // stays far below the 32 backend requests limit
const FALLBACK_TTL = 60; // seconds a page that fell back is cached, so recovery is quick

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only https and site-relative links are rendered; anything else is dropped. */
export function safeHref(value) {
  if (typeof value !== 'string' || !value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Source ids of every insertion point in the page, approved ids only, de-duplicated. */
export function findInsertionPoints(html) {
  const ids = new Set();
  const re = /<div\b[^>]*\bclass="([^"]*)"/g;
  let m = re.exec(html);
  while (m) {
    const classes = m[1].split(/\s+/);
    if (classes[0] === BLOCK_CLASS) {
      const src = classes.find((c) => c.startsWith('source-'));
      const id = src && src.slice('source-'.length);
      if (id && SOURCES[id]) ids.add(id);
    }
    m = re.exec(html);
  }
  return [...ids].slice(0, MAX_SOURCES_PER_PAGE);
}

/** Semantic, escaped HTML for one listing. Heading level comes from the source config. */
export function renderListing(items, { headingLevel = 3, maxItems = 6 } = {}) {
  const h = Math.min(Math.max(Number(headingLevel) || 3, 2), 6);
  const lis = (Array.isArray(items) ? items : []).slice(0, maxItems).map((item) => {
    const title = escapeHtml(item.title);
    const href = safeHref(item.url);
    const heading = href ? `<a href="${escapeHtml(href)}">${title}</a>` : title;
    const date = item.date && !Number.isNaN(Date.parse(item.date))
      ? `<p><time datetime="${escapeHtml(new Date(item.date).toISOString().slice(0, 10))}">${escapeHtml(new Date(item.date).toISOString().slice(0, 10))}</time></p>`
      : '';
    const summary = item.summary ? `<p>${escapeHtml(item.summary)}</p>` : '';
    return `<li><article><h${h}>${heading}</h${h}>${date}${summary}</article></li>`;
  });
  return lis.length ? `<ul>${lis.join('')}</ul>` : '';
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`timeout ${ms}ms`)), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function loadSource(id, getSecret) {
  const src = SOURCES[id];
  const headers = new Headers({ Accept: 'application/json' });
  if (src.secret) headers.set('Authorization', `Bearer ${await getSecret(src.secret)}`);
  const res = await withTimeout(fetch(src.url, {
    backend: src.backend, headers, cacheOverride: new CacheOverride({ ttl: src.ttl }),
  }), src.timeoutMs);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  const json = await res.json();
  return { html: renderListing(json[src.itemsKey], src), key: `listing-${id}` };
}

function originHeaders(req) {
  const out = new Headers({
    'X-BYO-CDN-Type': 'fastly', 'X-Push-Invalidation': 'enabled', Accept: 'text/html', 'Accept-Encoding': 'identity',
  });
  FORWARDED.forEach((n) => { const v = req.headers.get(n); if (v !== null) out.set(n, v); });
  return out;
}

export async function composePage(req, { origin, backend, getSecret }) {
  const url = new URL(req.url);
  const page = await fetch(`${origin}${url.pathname}${url.search}`, {
    backend, headers: originHeaders(req), cacheOverride: new CacheOverride('pass'),
  });
  const type = page.headers.get('content-type') || '';
  if (!page.ok || !type.includes('text/html')) return page; // 404, redirects, assets: untouched

  const html = await page.text();
  const ids = findInsertionPoints(html);
  const results = {};
  await Promise.all(ids.map(async (id) => {
    try {
      results[id] = await loadSource(id, getSecret);
    } catch (e) {
      console.log(`listing ${id} failed: ${e.message}`); // authored fallback stays in place
    }
  }));

  const headers = new Headers(page.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  const keys = new Set((page.headers.get('surrogate-key') || '').split(' ').filter(Boolean));
  Object.values(results).forEach((r) => keys.add(r.key));
  if (keys.size) headers.set('Surrogate-Key', [...keys].join(' '));

  if (!ids.length) return new Response(html, { status: page.status, headers });

  // The composed page must not outlive its freshest dependency: the origin's
  // Surrogate-Control (up to 2 days on aem.live) would otherwise pin stale data at the CDN.
  const failed = ids.some((id) => !results[id]);
  const ttl = failed ? FALLBACK_TTL : Math.min(...ids.map((id) => SOURCES[id].ttl || FALLBACK_TTL));
  headers.set('Surrogate-Control', `max-age=${ttl}`);
  headers.set('Cache-Control', `public, max-age=${Math.min(ttl, 60)}, must-revalidate`);

  const rewriter = new HTMLRewritingStream().onElement(`div.${BLOCK_CLASS}`, (el) => {
    const classes = (el.getAttribute('class') || '').split(/\s+/);
    const id = (classes.find((c) => c.startsWith('source-')) || '').slice('source-'.length);
    const result = results[id];
    if (result && result.html) {
      el.replaceChildren(`<div><div>${result.html}</div></div>`);
      el.setAttribute('data-ef-status', 'rendered');
    } else {
      el.setAttribute('data-ef-status', 'fallback');
    }
  });
  const body = new Response(html).body.pipeThrough(rewriter);
  return new Response(body, { status: page.status, headers });
}

/** Private route: never composed into public pages, never shared-cached, never indexed. */
export function privateResponse(req) {
  const auth = req.headers.get('Authorization') || '';
  const base = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', Vary: 'Authorization' };
  if (!/^Bearer [A-Za-z0-9._-]{16,}$/.test(auth)) {
    return new Response('Sign in required', { status: 401, headers: { ...base, 'WWW-Authenticate': 'Bearer' } });
  }
  // A real implementation validates the token with the IdP (JWKS) before any data call.
  return new Response('<p>Account data (prototype)</p>', { status: 200, headers: { ...base, 'Content-Type': 'text/html; charset=utf-8' } });
}
```

## `src/sources.js`: Approved data sources

```js
// Approved data sources. Authors pick an id (class `source-<id>`); they can never supply a URL.
export const SOURCES = {
  news: {
    url: 'http://127.0.0.1:8082/api/news.json', // prototype mock; production: an approved https API
    backend: 'listing-api',
    itemsKey: 'items',
    secret: 'API_TOKEN',
    ttl: 300,
    timeoutMs: 1500,
    headingLevel: 2, // = heading level of the listing's context + 1 (h1 page title -> h2)
    maxItems: 6,
  },
  slow: {
    url: 'http://127.0.0.1:8082/api/slow.json',
    backend: 'listing-api',
    itemsKey: 'items',
    ttl: 0,
    timeoutMs: 500,
  },
  broken: {
    url: 'http://127.0.0.1:8082/api/broken.json',
    backend: 'listing-api',
    itemsKey: 'items',
    ttl: 0,
    timeoutMs: 1500,
  },
};
```

## `src/index.js`: Entry point and routing

```js
/// <reference types="@fastly/js-compute" />
import { ConfigStore } from 'fastly:config-store';
import * as response from './lib/response.js';
import { log } from './lib/log.js';
import { SecretStoreManager } from './lib/config.js';
import { composePage, privateResponse } from './compose.js';

addEventListener('fetch', (event) => event.respondWith(handleRequest(event)));

function config(key, fallback) {
  try { return new ConfigStore('config_default').get(key) || fallback; } catch { return fallback; }
}

async function handleRequest(event) {
  const req = event.request;
  const url = new URL(req.url);
  let res;
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res = new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    } else if (url.pathname.startsWith('/my-account/')) {
      res = privateResponse(req);
    } else {
      const live = url.searchParams.has('live'); // prototype only: switch to the real EDS origin
      res = await composePage(req, {
        origin: live ? config('EDS_LIVE_ORIGIN', '') : config('EDS_ORIGIN', ''),
        backend: live ? 'eds-live' : 'eds',
        getSecret: (k) => SecretStoreManager.getSecret(k),
      });
    }
  } catch (err) {
    console.log(err);
    res = response.error();
  }
  log(req, res);
  return res;
}
```

## `test/compose-test.js`: Unit tests (mocha, Fastly modules stubbed)

```js
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const stubs = {
  'fastly:cache-override': 'export class CacheOverride { constructor(o) { this.o = o; } }',
  'fastly:html-rewriter': 'export class HTMLRewritingStream {}',
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (stubs[specifier]) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
    return next(specifier, context);
  },
});
let mod;
try { mod = await import('../src/compose.js'); } finally { hooks.deregister(); }
const {
  escapeHtml, safeHref, findInsertionPoints, renderListing, privateResponse,
} = mod;

describe('compose: pure functions', () => {
  it('escapes all HTML-significant characters', () => {
    assert.equal(escapeHtml('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    assert.equal(escapeHtml(undefined), '');
  });
  it('allows only https and site-relative links', () => {
    assert.equal(safeHref('/news/a'), '/news/a');
    assert.equal(safeHref('https://www.tcs.com/x'), 'https://www.tcs.com/x');
    ['javascript:alert(1)', 'http://insecure.example', '//evil.example', 'data:text/html,x', '', null]
      .forEach((v) => assert.equal(safeHref(v), null, String(v)));
  });
  it('finds approved insertion points only, once each', () => {
    const html = '<div class="dynamic-listing source-news"></div><div class="dynamic-listing source-news"></div>'
      + '<div class="dynamic-listing source-evil"></div><div class="cards source-news"></div>';
    assert.deepEqual(findInsertionPoints(html), ['news']);
  });
  it('renders a semantic list with a clamped heading level', () => {
    const out = renderListing([{ title: 'T', url: '/t', date: '2026-01-02', summary: 'S' }], { headingLevel: 1 });
    assert.equal(out, '<ul><li><article><h2><a href="/t">T</a></h2><p><time datetime="2026-01-02">2026-01-02</time></p><p>S</p></article></li></ul>');
  });
  it('returns nothing for empty or invalid data, so the fallback stays', () => {
    assert.equal(renderListing([]), '');
    assert.equal(renderListing(null), '');
  });
  it('caps the number of items', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ title: `t${i}` }));
    assert.equal((renderListing(items, { maxItems: 3 }).match(/<li>/g) || []).length, 3);
  });
  it('protects private responses from shared caches and indexing', () => {
    const anon = privateResponse(new Request('https://x/my-account/'));
    assert.equal(anon.status, 401);
    const ok = privateResponse(new Request('https://x/my-account/', { headers: { Authorization: 'Bearer abcdefghijklmnop1234' } }));
    [anon, ok].forEach((r) => {
      assert.equal(r.headers.get('cache-control'), 'private, no-store');
      assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.equal(r.headers.get('surrogate-key'), null);
    });
  });
});
```

## `fastly.toml`: Local backends and stores (test values only)

```toml
authors = []
description = "TCS composition prototype (scratch, not committed)"
language = "javascript"
manifest_version = 3
name = "tcs-composition-prototype"
service_id = ""

[local_server]
  [local_server.backends]
    [local_server.backends.eds]
      url = "http://127.0.0.1:8081"
    [local_server.backends.listing-api]
      url = "http://127.0.0.1:8082"
    [local_server.backends.eds-live]
      url = "https://main--tcs-eds--sradha-tcs.aem.live"
      override_host = "main--tcs-eds--sradha-tcs.aem.live"

  [local_server.config_stores]
    [local_server.config_stores.config_default]
      format = "inline-toml"
    [local_server.config_stores.config_default.contents]
      LOG_LEVEL = "info"
      EDS_ORIGIN = "http://127.0.0.1:8081"
      EDS_LIVE_ORIGIN = "https://main--tcs-eds--sradha-tcs.aem.live"

  [local_server.secret_stores]
    [[local_server.secret_stores.secret_default]]
      key = "API_TOKEN"
      data = "local-test-token-not-a-secret"
```
