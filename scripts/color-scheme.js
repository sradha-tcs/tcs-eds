/*
 * Page colour scheme: Light (default) or Dark.
 *
 * How it works:
 *   - The author sets the starting scheme per page with the "Dark Mode" page
 *     property in Universal Editor (blocks/tcs-proxy/proxy-page/proxy-page.model.json,
 *     field "darkmode"). AEM writes it to the page <head> as
 *     <meta name="darkmode" content="true|false">.
 *   - loadEager() in scripts.js reads it with getMetadata() and calls
 *     applyColorScheme(resolveColorScheme(value)) before the body appears,
 *     which sets data-color-scheme on <html>, so there is no light flash.
 *   - The Dark Mode switch in the site header (blocks/tcs-structure/header)
 *     calls toggleColorScheme() to change it for the current page view.
 *     The choice is not stored: the next page starts from its own property again.
 *   - styles/global.css applies the Dark colour roles to
 *     :root[data-color-scheme='dark'], so every token-based style (default
 *     content, sections, blocks, header and footer) turns dark at once,
 *     including sections and blocks authored as Light, and sets the CSS
 *     color-scheme so scrollbars and native form controls match.
 *
 * Universal Editor reloads the page when a page property changes, so the one
 * call at page load also covers editing. Light is always the default: the
 * operating system preference (prefers-color-scheme) is deliberately not used.
 *
 * No imports and no top-level side effects, so the logic runs in the unit
 * tests (test/scripts/color-scheme.test.mjs).
 */

/** Supported schemes, as written to the data-color-scheme attribute */
export const COLOR_SCHEMES = Object.freeze({
  LIGHT: 'light',
  DARK: 'dark',
});

/** Scheme of every page whose Dark Mode property is off or not set */
export const DEFAULT_COLOR_SCHEME = COLOR_SCHEMES.LIGHT;

/** Attribute on <html> that styles/global.css reads */
export const COLOR_SCHEME_ATTRIBUTE = 'data-color-scheme';

/** Page metadata written by the "Dark Mode" page property (read with getMetadata) */
export const DARK_MODE_METADATA = 'darkmode';

/**
 * Returns the scheme for a Dark Mode metadata value. AEM writes the boolean
 * page property as "true" or "false"; anything other than "true" (missing,
 * empty, unexpected) is Light.
 * @param {*} value The darkmode metadata value
 * @returns {string} 'dark' or 'light'
 */
export function resolveColorScheme(value) {
  const isDarkMode = String(value ?? '').trim().toLowerCase() === 'true';
  return isDarkMode ? COLOR_SCHEMES.DARK : DEFAULT_COLOR_SCHEME;
}

/**
 * Shows the page in a colour scheme.
 * @param {string} colorScheme 'light' or 'dark' (from resolveColorScheme)
 * @param {Element} [root] Element that carries the attribute; the <html> element
 */
export function applyColorScheme(colorScheme, root = document.documentElement) {
  root.setAttribute(COLOR_SCHEME_ATTRIBUTE, colorScheme);
}

/**
 * Returns the scheme the page is shown in. Anything other than 'dark'
 * (attribute missing or unexpected) is Light, as in the CSS.
 * @param {Element} [root] Element that carries the attribute; the <html> element
 * @returns {string} 'dark' or 'light'
 */
export function getColorScheme(root = document.documentElement) {
  return root.getAttribute(COLOR_SCHEME_ATTRIBUTE) === COLOR_SCHEMES.DARK
    ? COLOR_SCHEMES.DARK
    : DEFAULT_COLOR_SCHEME;
}

/**
 * Switches the page to the other scheme (Light to Dark, Dark to Light).
 * @param {Element} [root] Element that carries the attribute; the <html> element
 * @returns {string} The scheme the page is shown in now
 */
export function toggleColorScheme(root = document.documentElement) {
  const next = getColorScheme(root) === COLOR_SCHEMES.DARK
    ? COLOR_SCHEMES.LIGHT
    : COLOR_SCHEMES.DARK;
  applyColorScheme(next, root);
  return next;
}
