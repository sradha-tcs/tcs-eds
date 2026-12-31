/*
 * CTA Button settings. Pure (no DOM), so Node can import it for unit tests.
 * Property names come from the block spreadsheet, except linkTarget ("Button
 * Type"): linkType is Adobe's collapsed link field (bold / italic), so it can't
 * carry new window / modal.
 */

// default: the same window ('' from buttons authored before is the same)
export const TARGETS = ['default', 'newWindow', 'modal'];
export const VIEWS = ['button', 'icon', 'link'];
export const STYLES = ['primary', 'secondary', 'tertiary'];
export const ICONS = ['arrow-right', 'chevron-right', 'chevron-down', 'search'];
export const ALIGNMENTS = ['left', 'center', 'right'];
// '' = as in Figma: the Link view underlined, buttons not
export const DECORATIONS = ['', 'underline', 'none'];

export const DEFAULTS = Object.freeze({
  linkTarget: 'default',
  linkView: 'button',
  linkStyle: 'primary',
  linkIcon: 'arrow-right',
  linkAlignment: 'left',
  textDecoration: '',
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
// buttonType / buttonView / buttonStyle and linkType are the spreadsheet's names
const KEYS = {
  link: 'link',
  linktext: 'linkText',
  linktitle: 'linkTitle',
  linktarget: 'linkTarget',
  buttontype: 'linkTarget',
  linktype: 'linkTarget',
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
  if (linkView === 'link') return ['cta-button-link'];
  const classes = ['button', linkStyle];
  if (linkView === 'icon') classes.push('cta-button-icon-only');
  return classes;
}

/**
 * True when the label is underlined: Underline, or Default for the Link view
 * (Figma Link Button); None never.
 * @param {{ linkView: string, textDecoration: string }} config
 * @returns {boolean}
 */
export function isUnderlined({ linkView, textDecoration }) {
  if (textDecoration === 'underline') return true;
  return textDecoration === '' && linkView === 'link';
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
