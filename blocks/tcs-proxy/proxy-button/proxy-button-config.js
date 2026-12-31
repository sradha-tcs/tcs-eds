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

export function settingOf(key) {
  return KEYS[String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '')];
}

const loose = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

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

export function linkClasses({ linkView, linkStyle }) {
  if (linkView === 'link') return ['proxy-button-link'];
  const classes = ['button', linkStyle];
  if (linkView === 'icon') classes.push('proxy-button-icon-only');
  return classes;
}

export function isUnderlined({ textDecoration }) {
  return textDecoration === 'underline';
}

export function iconOf({ linkView, linkIcon }) {
  if (linkView === 'icon') return linkIcon;
  return linkView === 'link' ? 'chevron-right' : 'arrow-right';
}

export function opensInModal(href, origin) {
  try {
    const url = new URL(href, origin);
    return url.origin === origin && /^https?:$/.test(url.protocol);
  } catch {
    return false;
  }
}
