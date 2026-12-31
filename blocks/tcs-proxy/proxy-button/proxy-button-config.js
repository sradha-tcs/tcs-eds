/*
 * Proxy Button settings. Pure (no DOM), so Node can import it for unit tests.
 * Property names come from the block spreadsheet, except linkTarget ("Button
 * Type"): linkType is Adobe's collapsed link field (bold / italic) and
 * buttonType fails xwalk/no-orphan-collapsible-fields; both are read as aliases.
 */

export const TARGETS = ['default', 'newWindow', 'modal'];
export const VIEWS = ['button', 'icon', 'link'];
export const STYLES = ['primary', 'secondary', 'tertiary'];
export const ICONS = ['arrow-right', 'chevron-right', 'chevron-down', 'search'];
export const ALIGNMENTS = ['left', 'center', 'right'];
export const DECORATIONS = ['none', 'underline'];

export const DEFAULTS = Object.freeze({
  linkTarget: 'default',
  linkView: 'button',
  linkStyle: 'primary',
  linkIcon: 'arrow-right',
  linkAlignment: 'left',
  textDecoration: 'none',
});

const OPTIONS = {
  linkTarget: TARGETS,
  linkView: VIEWS,
  linkStyle: STYLES,
  linkIcon: ICONS,
  linkAlignment: ALIGNMENTS,
  textDecoration: DECORATIONS,
};

// normalised row keys (lower case, letters and digits) to setting names;
// linkType, buttonType, buttonView and buttonStyle are the spreadsheet's names
const KEYS = {
  link: 'link',
  linktext: 'linkText',
  linktitle: 'linkTitle',
  linktarget: 'linkTarget',
  linktype: 'linkTarget',
  buttontype: 'linkTarget',
  linkview: 'linkView',
  buttonview: 'linkView',
  linkstyle: 'linkStyle',
  buttonstyle: 'linkStyle',
  linkicon: 'linkIcon',
  linkalignment: 'linkAlignment',
  textdecoration: 'textDecoration',
};

/**
 * The setting a row key stands for, whatever its case or separators.
 * @param {string} key the row's first cell
 * @returns {string|undefined}
 */
export function settingOf(key) {
  return KEYS[String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '')];
}

// option values compared without case or separators ("New Window" = "newWindow")
const loose = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Valid settings from the authored values: unknown values fall back to the
 * default, with a warning for the console.
 * @param {Object<string, string>} values authored values by setting name
 * @returns {{ config: Object, warnings: string[] }}
 */
export function normalizeConfig(values = {}) {
  const config = { ...DEFAULTS };
  const warnings = [];
  Object.entries(OPTIONS).forEach(([name, allowed]) => {
    const raw = values[name];
    if (raw === undefined || String(raw).trim() === '') return;
    const match = allowed.find((option) => loose(option) === loose(raw));
    if (match === undefined) {
      warnings.push(`${name} "${raw}" is not an option; using "${DEFAULTS[name]}"`);
    } else {
      config[name] = match;
    }
  });
  return { config, warnings };
}

/**
 * The classes of the link for a view and style.
 * @param {{ linkView: string, linkStyle: string }} config
 * @returns {string[]}
 */
export function linkClasses({ linkView, linkStyle }) {
  if (linkView === 'link') return ['proxy-button-link'];
  const classes = ['button', linkStyle];
  if (linkView === 'icon') classes.push('proxy-button-icon-only');
  return classes;
}

/**
 * True when the label is underlined: only when Text Decoration is Underline
 * (the spreadsheet's default is none).
 * @param {{ textDecoration: string }} config
 * @returns {boolean}
 */
export function isUnderlined({ textDecoration }) {
  return textDecoration === 'underline';
}

/**
 * The icon shown with the label: the chosen icon for the Icon view, the
 * Figma arrow for buttons and the Figma chevron for links.
 * @param {{ linkView: string, linkIcon: string }} config
 * @returns {string}
 */
export function iconOf({ linkView, linkIcon }) {
  if (linkView === 'icon') return linkIcon;
  return linkView === 'link' ? 'chevron-right' : 'arrow-right';
}

/**
 * True when the address can open in the modal: a page of this site.
 * @param {string} href the link address
 * @param {string} origin the page origin
 * @returns {boolean}
 */
export function opensInModal(href, origin) {
  try {
    const url = new URL(href, origin);
    return url.origin === origin && /^https?:$/.test(url.protocol);
  } catch {
    return false;
  }
}
