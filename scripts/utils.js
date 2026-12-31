/*
 * Small helpers shared by blocks.
 * Page decoration stays in scripts.js; this file has no side effects when imported,
 * so the pure helpers can be unit tested in Node (test/scripts/utils.test.mjs).
 */

/** The query index of the site (helix-query.yaml, target /query-index.json). */
const QUERY_INDEX = '/query-index.json';
const QUERY_INDEX_PAGE_SIZE = 500;

/** Folders whose first segment is not a locale but hold one (paths.json). */
const LOCALE_FOLDERS = ['language-masters'];
const LOCALE = /^[a-z]{2}(-[a-z]{2})?$/;

/** The site folder at the start of an AEM author page path: `/content/<site>` (not the DAM). */
const AUTHOR_SITE_FOLDER = /^\/content\/(?!dam\/)[^/]+(?=\/|$)/;

const idCounters = new Map();
let queryIndex;

/**
 * True when the visitor asked the system for less motion.
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns an id that is unique on the page: `prefix-1`, `prefix-2`, …
 * @param {string} prefix The start of the id, e.g. the block name
 * @returns {string}
 */
export function uniqueId(prefix) {
  const next = (idCounters.get(prefix) || 0) + 1;
  idCounters.set(prefix, next);
  return `${prefix}-${next}`;
}

/**
 * True for links that are safe to open: http(s), mailto, tel and relative links.
 * Rejects javascript:, data: and any other scheme.
 * @param {string} value A URL or path
 * @returns {boolean}
 */
export function isSafeUrl(value) {
  const url = String(value || '').trim();
  if (!url) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (scheme) return ['http', 'https', 'mailto', 'tel'].includes(scheme[1].toLowerCase());
  return /^(\/|\.{1,2}\/|#|\?|\w)/.test(url);
}

/**
 * The published path of a page. On AEM author (Universal Editor) a page path starts with
 * the site folder and ends with `.html`; on the published site it has neither:
 * `/content/tcs-eds/us/en/home.html` becomes `/us/en/home`. A published path only loses
 * its `.html`.
 * @param {string} path A page path from the address bar or an authored link
 * @returns {string} The published path, or '' for an empty path
 */
export function toSitePath(path) {
  const value = String(path || '').trim();
  if (!value) return '';
  const withoutSiteFolder = value.replace(AUTHOR_SITE_FOLDER, '');
  return withoutSiteFolder.replace(/\.html$/, '') || '/';
}

/**
 * A link to a published page that opens where the visitor is. On AEM author (the current
 * page is below `/content/<site>` and ends with `.html`) it is the author page:
 * `/us/en/careers` becomes `/content/tcs-eds/us/en/careers.html`. On the published site,
 * whose paths have no `.html`, it is the path itself.
 * @param {string} path A published page path, e.g. `/us/en/careers`
 * @param {string} currentPath The path of the current page (window.location.pathname)
 * @returns {string}
 */
export function pageLink(path, currentPath) {
  const current = String(currentPath || '');
  const siteFolder = current.endsWith('.html') && AUTHOR_SITE_FOLDER.exec(current)?.[0];
  if (!siteFolder || !String(path).startsWith('/')) return path;
  return path === '/' ? `${siteFolder}.html` : `${siteFolder}${path}.html`;
}

/**
 * The home path of the locale a page belongs to: `/en`, `/de-de`, `/language-masters/en`,
 * or '' when the path has no locale.
 * @param {string} pathname A page path, e.g. `/en/what-we-do/cloud`
 * @returns {string}
 */
export function localeRoot(pathname) {
  const [first, second] = String(pathname || '').split('/').filter(Boolean);
  if (LOCALE_FOLDERS.includes(first) && LOCALE.test(second || '')) return `/${first}/${second}`;
  return LOCALE.test(first || '') ? `/${first}` : '';
}

/**
 * Every row of the site's query index (path, title, …), loaded once per page.
 * Resolves with [] when the index can't be loaded (for example in Universal Editor).
 * @returns {Promise<Object[]>}
 */
export function fetchQueryIndex() {
  if (!queryIndex) {
    queryIndex = (async () => {
      const rows = [];
      try {
        let total = Infinity;
        while (rows.length < total) {
          // the pages of the index depend on each other (offset)
          // eslint-disable-next-line no-await-in-loop
          const response = await fetch(`${QUERY_INDEX}?offset=${rows.length}&limit=${QUERY_INDEX_PAGE_SIZE}`);
          if (!response.ok) break;
          // eslint-disable-next-line no-await-in-loop
          const json = await response.json();
          const data = Array.isArray(json.data) ? json.data : [];
          rows.push(...data);
          total = Number(json.total) || rows.length;
          if (!data.length) break;
        }
      } catch {
        // no index: the callers show their empty state
      }
      return rows;
    })();
  }
  return queryIndex;
}
