/*
 * TCS proxy section: approved configuration values.
 *
 * Single source of truth for the TCS section properties, shared by the browser
 * (proxy-section.js) and the model check (tools/section-model-check.mjs), which
 * fails when proxy-section.model.json or proxy-section.css drift from it.
 * Pure data and functions: no DOM access, so Node can import it too.
 *
 * Colours are approved roles from the TCS Design System V2 Figma "Color roles"
 * collection, applied through global.css classes, never as hex values.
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

/**
 * Style (sectionStyle): value -> classes set on the section. The value itself is
 * set too, as a stable hook; the look comes only from global.css classes:
 *   .light        band (no gap, padded inside) on --color-background-alt
 *   .theme-light  light roles, so Grey stays light inside a dark context
 *   .dark         dark roles (light text, links, buttons) and a Blue 950 band
 * Default ("") adds nothing: the section inherits the page (or parent) colours.
 */
export const SECTION_STYLES = {
  '': { label: 'Default', classes: [], figma: 'No fill: the page (or parent) background shows' },
  'bg-grey': { label: 'Grey', classes: ['theme-light', 'light'], figma: 'Surface/Canvas, Light = Monochrome/Grey 050' },
  'bg-dark': { label: 'Dark', classes: ['dark'], figma: 'Surface/Canvas, Dark = Blue/950' },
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
  sectionStyle: '',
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
 * The Style of a section saved before the Style field, from the former Style Mode
 * and Background Color fields, matching how they looked: Dark Mode (both dark
 * colours were Blue 950) is Dark, Light grey is Grey, White and None are Default.
 * @param {DOMStringMap|Object} data The section dataset (lowercase keys)
 * @returns {string} A SECTION_STYLES value
 */
export function legacyStyle(data) {
  if (String(data.stylemode || '').trim() === 'dark') return 'bg-dark';
  return String(data.backgroundcolorlight || '').trim() === 'light-canvas' ? 'bg-grey' : '';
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
  // Once saved (even as Default), Style decides; before that the former fields do.
  const sectionStyle = data.sectionstyle === undefined
    ? legacyStyle(data)
    : pick(data.sectionstyle, Object.keys(SECTION_STYLES), SECTION_DEFAULTS.sectionStyle, 'Style');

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
    sectionStyle,
    roundedEdge: isTrue(data.roundededge ?? SECTION_DEFAULTS.roundedEdge),
    image,
    warnings,
  };
}
