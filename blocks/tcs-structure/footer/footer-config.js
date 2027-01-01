/*
 * Footer: settings and plain rules (no page access), so the unit tests can run them in Node.
 * See README.md for the content model.
 */

/** The footer page used when the page has no "footer" metadata. */
export const DEFAULT_FOOTER_PATH = '/references/footer-references/footer';

/** The Footer field rows the block reads, by normalized field name (see normalizeKey). */
export const FIELDS = [
  'conversationcanvaspath', 'copyright', 'secondaryfooterlinks', 'socialmedialinks',
  'tcslogo', 'tcslogoalt', 'tcslogolink',
  'tatalogo', 'tatalogoalt', 'tatalogolink',
];

/** The Footer Style that shows the TCS and TATA logos. */
export const FLYOUT = 'flyout';

/** The two kinds of footer items, by their Universal Editor model id. */
export const ITEMS = Object.freeze({
  LINK: 'footer-link',
  SOCIAL: 'footer-social-media',
});

/** Text the block adds for screen readers and as fallbacks. */
export const LABELS = Object.freeze({
  links: 'Footer',
  socialMedia: 'Social media',
  newWindow: ' (opens in a new tab)',
  tcsLogo: 'Tata Consultancy Services',
  tataLogo: 'Tata Group',
});

/**
 * The copyright text with every {year} replaced by the given year.
 * @param {string} text e.g. "©TATA Consultancy Services {year}"
 * @param {number} year e.g. 2027
 * @returns {string} e.g. "©TATA Consultancy Services 2027"
 */
export function withCurrentYear(text, year) {
  return String(text || '').replaceAll('{year}', String(year));
}

/**
 * True when an "Open in New Window" toggle is on. The page shows a toggle as "true" or
 * "false".
 * @param {string} value
 * @returns {boolean}
 */
export function isSwitchedOn(value) {
  return String(value || '').trim().toLowerCase() === 'true';
}

/**
 * A short name for a link without one, from its address: "https://www.linkedin.com/company"
 * becomes "linkedin.com".
 * @param {string} href
 * @returns {string} '' when the address has no host (e.g. a page path)
 */
export function siteName(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
