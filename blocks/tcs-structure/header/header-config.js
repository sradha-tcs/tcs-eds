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

/*
 * Light or dark surface under the logo bar. "Dark" means white logos contrast better
 * than black ones: relative luminance below ≈0.179, where the WCAG contrast ratio
 * against white and against black is the same.
 */
export const DARK_LUMINANCE = 0.179;

/**
 * WCAG relative luminance of an sRGB colour.
 * @param {number[]} rgb red, green, blue from 0 to 255
 * @returns {number} 0 (black) to 1 (white)
 */
export function relativeLuminance([r, g, b]) {
  const [R, G, B] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/** whether a surface of this luminance needs white logos */
export function isDarkLuminance(luminance) {
  return luminance < DARK_LUMINANCE;
}

/**
 * A computed CSS colour: "rgb(10, 33, 50)", "rgba(0, 0, 0, 0)", "rgb(10 33 50 / 50%)"
 * or "color(srgb 0.1 0.2 0.3 / 0.5)".
 * @param {string} value
 * @returns {{rgb: number[], alpha: number}|null} null when not parseable
 */
export function parseColor(value) {
  const css = text(value).toLowerCase();
  const alphaOf = (part) => {
    if (part === undefined) return 1;
    return part.endsWith('%') ? Number.parseFloat(part) / 100 : Number.parseFloat(part);
  };
  let match = css.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (match) {
    return { rgb: match.slice(1, 4).map(Number), alpha: alphaOf(match[4]) };
  }
  match = css.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (match) {
    return { rgb: match.slice(1, 4).map((c) => Number(c) * 255), alpha: alphaOf(match[4]) };
  }
  return null;
}

/**
 * The mean relative luminance of image pixels (canvas ImageData data), ignoring
 * pixels that are mostly transparent.
 * @param {ArrayLike<number>} data RGBA bytes
 * @returns {number|null} null when no pixel counts
 */
export function averageLuminance(data) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] >= 128) {
      sum += relativeLuminance([data[i], data[i + 1], data[i + 2]]);
      count += 1;
    }
  }
  return count ? sum / count : null;
}

/** the URL in a CSS url("…") value (as proxy-section.js writes it), or "" */
export function cssUrlOf(value) {
  const match = text(value).match(/^url\(\s*(["']?)(.*?)\1\s*\)$/);
  if (!match || !match[2]) return '';
  try {
    return decodeURIComponent(match[2]);
  } catch (e) {
    return match[2];
  }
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
