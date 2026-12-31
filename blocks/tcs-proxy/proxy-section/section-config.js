/*
 * TCS proxy section: approved configuration values.
 *
 * Single source of truth for the TCS section properties, shared by the browser
 * (proxy-section.js) and the model check (tools/section-model-check.mjs), which
 * fails when proxy-section.model.json or proxy-section.css drift from it.
 * Pure data and functions: no DOM access, so Node can import it too.
 *
 * Colours are approved roles from the TCS Design System V2 Figma "Color roles"
 * collection. The tokens resolve per theme (.theme-light / .theme-dark in
 * styles/global.css), so each value maps to a role, never to a hex value.
 */

/**
 * Width Type (sectionWidth): values are also the classes set on the section
 * (layout rules: styles/global.css). Sections saved before the rename store the
 * same values as contentWidth, which is still read (resolveSectionConfig).
 */
export const SECTION_WIDTHS = ['full-width', 'fixed-width'];

/**
 * Text width (textWidth): every value except the default is a class on the
 * section (proxy-section.css); the default adds nothing.
 */
export const TEXT_WIDTHS = ['text-width-default', 'text-width-right-space'];

/** Style Mode (styleMode): value -> theme class from styles/global.css */
export const STYLE_MODES = {
  light: 'theme-light',
  dark: 'theme-dark',
};

/**
 * Background Color per Style Mode. One authoring field per mode
 * (backgroundColorLight / backgroundColorDark), shown by a Universal Editor
 * condition on Style Mode, so a colour of the other mode can't be selected.
 * The class is "bg-{value}" (proxy-section.css).
 */
export const BACKGROUND_COLORS = {
  light: {
    field: 'backgroundColorLight',
    default: 'light-panel',
    options: {
      none: { label: 'None (transparent)', token: null, figma: 'No fill: the page (or parent) background shows' },
      'light-panel': { label: 'White (Surface Panel)', token: '--color-surface-panel', figma: 'Surface/Panel, Light = Monochrome/White' },
      'light-canvas': { label: 'Light grey (Surface Canvas)', token: '--color-surface-canvas', figma: 'Surface/Canvas, Light = Monochrome/Grey 050' },
    },
  },
  dark: {
    field: 'backgroundColorDark',
    default: 'dark-canvas',
    options: {
      'dark-canvas': { label: 'Dark blue (Surface Canvas)', token: '--color-surface-canvas', figma: 'Surface/Canvas, Dark = Blue/950' },
      'dark-panel': { label: 'Dark grey (Surface Panel)', token: '--color-surface-panel', figma: 'Surface/Panel, Dark = Monochrome/Grey 900' },
    },
  },
};

/** Image Focal Point (backgroundPosition): value -> CSS object/background position */
export const BACKGROUND_POSITIONS = {
  center: 'center',
  top: 'center top',
  bottom: 'center bottom',
  left: 'left center',
  right: 'right center',
};

/** Defaults, applied when a property was never saved */
export const SECTION_DEFAULTS = {
  sectionWidth: 'full-width',
  textWidth: 'text-width-default',
  styleMode: 'light',
  roundedEdge: false,
  backgroundOverlay: true,
  backgroundPosition: 'center',
};

/** Anchor name: same rule as the field validation in proxy-section.model.json */
export const ANCHOR_PATTERN = '^#?[a-z0-9][a-z0-9-]*$';

/**
 * Turns an author anchor name into the section id. A valid name is kept as typed,
 * without its optional leading "#", so links to it keep working; anything else
 * becomes lowercase letters, digits and hyphens, starting with a letter or digit.
 * @param {string} text Author value
 * @returns {string} The id, empty when nothing valid is left
 */
export function toAnchorId(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/[^0-9a-z-]+/g, '-')
    .replace(/^-+/, '');
}

const isTrue = (value) => String(value).trim().toLowerCase() === 'true';
const isFalse = (value) => String(value).trim().toLowerCase() === 'false';

/**
 * A property under its current name, else under the name existing content saved
 * it with (renamed fields keep working without a content migration).
 * @param {DOMStringMap|Object} data The section dataset (lowercase keys)
 * @param {string} key Current property name, lowercase
 * @param {string} legacyKey Former property name, lowercase
 * @returns {string|undefined}
 */
export function readValue(data, key, legacyKey) {
  const value = data[key];
  return value === undefined || value === '' ? data[legacyKey] : value;
}

/**
 * Resolves the effective TCS configuration of a section from its data attributes
 * (set from the section properties by the delivery pipeline on published pages,
 * and by AEM in the editor). Invalid or incompatible values fall back to the
 * approved default and are reported in `warnings`.
 * @param {DOMStringMap|Object} data The section dataset (lowercase keys)
 * @returns {Object} The resolved configuration
 */
export function resolveSectionConfig(data = {}) {
  const warnings = [];
  const pick = (value, allowed, fallback, label) => {
    if (value === undefined || value === '') return fallback;
    const v = String(value).trim();
    if (allowed.includes(v)) return v;
    warnings.push(`${label} "${v}" is not an approved value, using "${fallback}".`);
    return fallback;
  };

  const sectionWidth = pick(readValue(data, 'sectionwidth', 'contentwidth'), SECTION_WIDTHS, SECTION_DEFAULTS.sectionWidth, 'Width Type');
  const textWidth = pick(data.textwidth, TEXT_WIDTHS, SECTION_DEFAULTS.textWidth, 'Text width');

  // Style Mode: only themed when the section was configured, otherwise it inherits
  // (a fragment section in a dark section stays dark).
  const configured = ['stylemode', 'backgroundcolorlight', 'backgroundcolordark']
    .some((key) => data[key] !== undefined && data[key] !== '');
  const styleMode = configured
    ? pick(data.stylemode, Object.keys(STYLE_MODES), SECTION_DEFAULTS.styleMode, 'Style Mode')
    : null;

  let backgroundColor = null;
  if (styleMode) {
    const palette = BACKGROUND_COLORS[styleMode];
    backgroundColor = pick(
      data[palette.field.toLowerCase()],
      Object.keys(palette.options),
      palette.default,
      `Background Color (${styleMode})`,
    );
  }

  const imageSrc = String(data.backgroundimage || '').trim();
  const image = imageSrc ? {
    src: imageSrc,
    alt: String(data.backgroundimagedescription || '').trim(),
    overlay: !isFalse(data.backgroundoverlay ?? SECTION_DEFAULTS.backgroundOverlay),
    position: pick(data.backgroundposition, Object.keys(BACKGROUND_POSITIONS), SECTION_DEFAULTS.backgroundPosition, 'Image Focal Point'),
  } : null;

  return {
    sectionWidth,
    textWidth,
    styleMode,
    backgroundColor,
    roundedEdge: isTrue(data.roundededge ?? SECTION_DEFAULTS.roundedEdge),
    image,
    warnings,
  };
}
