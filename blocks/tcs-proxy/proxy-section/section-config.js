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

/** Content Width (contentWidth): values are also the classes set on the section */
export const CONTENT_WIDTHS = ['fixed-width', 'full-width'];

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
  contentWidth: 'fixed-width',
  styleMode: 'light',
  roundedEdge: false,
  backgroundOverlay: true,
  backgroundPosition: 'center',
};

/** Anchor Name: same rule as the field validation in proxy-section.model.json */
export const ANCHOR_PATTERN = '^[a-z][a-z0-9]*(-[a-z0-9]+)*$';

/**
 * Normalises an author anchor name to a valid, predictable id:
 * lowercase letters, digits and single hyphens, starting with a letter.
 * @param {string} text Author value
 * @returns {string} The id, empty when nothing valid is left
 */
export function toAnchorId(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^0-9a-z]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .replace(/-+$/, '');
}

const isTrue = (value) => String(value).trim().toLowerCase() === 'true';
const isFalse = (value) => String(value).trim().toLowerCase() === 'false';

/**
 * Resolves the effective TCS configuration of a section from its data attributes
 * (section-metadata rows: set by the delivery pipeline on published pages, by
 * decorateSections() in the editor). Invalid or incompatible values fall back
 * to the approved default and are reported in `warnings`.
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

  const contentWidth = pick(data.contentwidth, CONTENT_WIDTHS, SECTION_DEFAULTS.contentWidth, 'Content Width');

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
    contentWidth,
    styleMode,
    backgroundColor,
    roundedEdge: isTrue(data.roundededge ?? SECTION_DEFAULTS.roundedEdge),
    image,
    warnings,
  };
}
