/*
 * Header logo bar configuration: the authored properties of the Header block
 * (a key-value block, _header.json) normalized into a safe configuration, and
 * the block classes that style it. Pure (no DOM), so Node can import it
 * (node --test).
 *
 * Every option comes from a controlled list, so no authored text becomes a
 * class name; unknown values fall back to the defaults. Links accept only
 * site paths, fragments and http(s) URLs.
 */

export const BREAKPOINTS = ['mobile', 'tablet', 'desktop'];

/** authored option value → configuration value (the first entry is the default) */
export const DISPLAYS = { default: 'overlay', 'standard-header': 'standard' };
export const STYLES = { default: 'transparent', solid: 'solid' };

export const DEFAULT_TCS_LOGO_ALT = 'Tata Consultancy Services';
export const DEFAULT_TATA_LOGO_ALT = 'TATA Group';
export const MENU_DEPTH = { min: 1, max: 3, fallback: 3 };

/**
 * The properties that mark a Header block as a logo bar. A Header without any of
 * them (the site header, or a Header authored before the logo bar) shows the
 * navigation page as before.
 */
export const BRAND_BAR_KEYS = ['tcslogo', 'tcslogoalt', 'tcslogolink', 'tatalogo', 'tatalogoalt',
  'tatalogolink', 'headerdisplay', 'headerstyle', 'stickydesktop', 'stickytablet', 'stickymobile'];

const YES = ['true', 'yes', 'on', '1'];
const text = (value) => String(value ?? '').trim();

/**
 * A property name as a lookup key: lower case, letters and digits only, so
 * "tcsLogoAlt", "tcs-logo-alt" and "TCS Logo Alt" give the same key.
 * @param {string} name
 * @returns {string}
 */
export function keyOf(name) {
  return text(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Whether the authored properties configure a logo bar.
 * @param {Object<string, string>} raw properties keyed by keyOf()
 * @returns {boolean}
 */
export function isBrandBar(raw = {}) {
  return BRAND_BAR_KEYS.some((name) => name in raw);
}

/**
 * A link target that is safe to render: a site path ("/en/home"), a fragment
 * ("#main") or an http(s) URL. Anything else (javascript:, data:, "//host",
 * plain text) gives "", so the logo renders without a link.
 * @param {string} value
 * @returns {string}
 */
export function safeHref(value) {
  const href = text(value);
  if (/^\/(?!\/)/.test(href) || href.startsWith('#')) return href;
  return /^https?:\/\/[^\s/]+/i.test(href) ? href : '';
}

/**
 * Whether the current page is the navigation page. In Universal Editor the page path
 * is the AEM path ("/content/tcs-eds/references/header-references/nav.html"), on the
 * site the delivered path ("/references/header-references/nav").
 * @param {string} pagePath the current page's pathname
 * @param {string} navPath the navigation page's path
 * @returns {boolean}
 */
export function isNavPage(pagePath, navPath) {
  const strip = (path) => text(path).replace(/\.html$/, '').replace(/\/$/, '');
  const page = strip(pagePath);
  const nav = strip(navPath);
  return !!nav && (page === nav || page.endsWith(nav.startsWith('/') ? nav : `/${nav}`));
}

/** the menu depth from 1 to 3; empty or invalid: 3 */
export function menuDepthOf(value) {
  const depth = Number.parseInt(text(value), 10);
  if (Number.isNaN(depth)) return MENU_DEPTH.fallback;
  return Math.min(MENU_DEPTH.max, Math.max(MENU_DEPTH.min, depth));
}

/**
 * The normalized configuration.
 * @param {Object<string, string>} raw properties keyed by keyOf(), as text
 *   (images are read from the DOM by header.js and passed separately)
 * @returns {{
 *   tcsLogoAlt: string, tcsLogoLink: string, tataLogoAlt: string, tataLogoLink: string,
 *   display: 'overlay'|'standard', style: 'transparent'|'solid',
 *   sticky: {mobile: boolean, tablet: boolean, desktop: boolean},
 *   menu: {rootPath: string, depth: number}
 * }}
 */
export function normalizeHeaderConfig(raw = {}) {
  const option = (value, options) => options[text(value).toLowerCase()]
    || Object.values(options)[0];
  return {
    tcsLogoAlt: text(raw.tcslogoalt) || DEFAULT_TCS_LOGO_ALT,
    tcsLogoLink: safeHref(raw.tcslogolink),
    tataLogoAlt: text(raw.tatalogoalt) || DEFAULT_TATA_LOGO_ALT,
    tataLogoLink: safeHref(raw.tatalogolink),
    display: option(raw.headerdisplay, DISPLAYS),
    style: option(raw.headerstyle, STYLES),
    sticky: Object.fromEntries(BREAKPOINTS.map((bp) => [
      bp, YES.includes(text(raw[`sticky${bp}`]).toLowerCase()),
    ])),
    // authored in the dialog; the menu itself is not rendered yet
    menu: { rootPath: safeHref(raw.menurootpath), depth: menuDepthOf(raw.menudepth) },
  };
}

/**
 * The block classes for a configuration.
 * @param {ReturnType<typeof normalizeHeaderConfig>} config
 * @param {{siteHeader: boolean}} options display and sticky apply only to the
 *   site header (body > header); a Header in a page section stays in its flow
 * @returns {string[]}
 */
export function classesOf(config, { siteHeader }) {
  const classes = ['header-brand-bar', `header-${config.style}`];
  if (siteHeader) {
    classes.push(`header-${config.display}`);
    BREAKPOINTS.forEach((bp) => {
      if (config.sticky[bp]) classes.push(`header-sticky-${bp}`);
    });
  }
  return classes;
}
