/*
 * Image Composition: the authored settings, without the DOM.
 * Pure functions, so test/blocks/tcs-content/image-composition/ can run them with
 * node --test; image-composition.js reads the rows and builds the markup.
 *
 * The values below are the contract with _image-composition.json: keep both in step.
 */

/* ============================================================= constants */

/** Most collage images; further items get no slot (flagged in the editor). */
export const MAX_IMAGES = 9;

export const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5'];
export const DEFAULT_HEADING = 'h2';

export const CTA_TARGETS = ['', 'new-window'];
export const CTA_STYLES = ['primary', 'primary-no-arrow', 'secondary', 'secondary-no-arrow'];
export const CTA_BACKGROUNDS = ['', 'button-bg-white', 'button-bg-blue', 'button-bg-translucent'];
export const CTA_SHAPES = ['', 'button-rectangle'];

export const TITLE_WEIGHTS = ['', 'title-regular', 'title-semibold'];
export const DESCRIPTION_SIZES = ['', 'title-16', 'title-18'];
export const BACKGROUND_COLORS = ['', 'bg-navy'];
export const IMAGE_ANIMATIONS = ['', 'images-float', 'images-zigzag-parallax', 'images-parallax'];
export const IMAGE_COLOURS = ['', 'images-normal', 'images-black-white'];
export const IMAGE_TREATMENTS = ['black-white', 'normal'];
export const DEFAULT_TREATMENT = 'black-white';

/**
 * The block's own properties, as normalized keys (normalizeKey). A key-value row
 * whose key is not listed is not a property: it is read as a Collage image item.
 */
export const CONFIG_KEYS = [
  'eyebrow', 'title', 'titletype', 'titlehidden', 'description', 'showdescription',
  'primaryctatext', 'primarycta', 'primaryctatarget', 'primaryctastyle',
  'primaryctabackground', 'primaryctashape',
  'secondaryctatext', 'secondarycta', 'secondaryctatarget', 'secondaryctastyle',
  'secondaryctabackground', 'secondaryctashape',
  'titleweight', 'descriptionsize', 'backgroundcolor',
  'backgroundimage', 'backgroundimagealt', 'textureimage',
  'imageanimation', 'imagecolour',
];

/* ======================================================= parsing helpers */

/**
 * The key of a key-value row as compared with CONFIG_KEYS: lower case, letters and
 * digits only ("primaryCtaText" and "Primary CTA text" both give "primaryctatext").
 * @param {string} name The text of the row's first cell
 * @returns {string}
 */
export function normalizeKey(name) {
  return String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * True when a row key names one of the block's properties.
 * @param {string} name The text of the row's first cell
 * @returns {boolean}
 */
export function isConfigKey(name) {
  return CONFIG_KEYS.includes(normalizeKey(name));
}

/* ========================================= validation and normalization */

/**
 * The value when it is one of the allowed ones, else the fallback.
 * Compared trimmed and in lower case.
 * @param {string} value
 * @param {string[]} allowed
 * @param {string} fallback
 * @returns {string}
 */
export function pick(value, allowed, fallback) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return allowed.includes(normalized) ? normalized : fallback;
}

/**
 * An authored boolean ("true" / "false", any case); anything else gives the fallback.
 * @param {string|boolean|undefined} value
 * @param {boolean} fallback
 * @returns {boolean}
 */
export function toBoolean(value, fallback) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return fallback;
}

/**
 * True for a link a CTA may use: relative, a fragment or query, or an http(s),
 * mailto or tel URL. Rejects other schemes such as javascript: and data:.
 * @param {string} href
 * @returns {boolean}
 */
export function isSafeHref(href) {
  const value = String(href ?? '').trim();
  if (!value) return false;
  const scheme = value.match(/^([a-z][a-z0-9+.-]*):/i);
  return !scheme || ['http', 'https', 'mailto', 'tel'].includes(scheme[1].toLowerCase());
}

/**
 * The heading level: the authored Title heading level, else the level of a heading
 * the title cell already holds (titleType may arrive collapsed into it), else h2.
 * Levels below h5 become h5 (the model offers H1 to H5).
 * @param {string} titleType The authored Title heading level
 * @param {string} [cellHeading] Tag name of a heading inside the title cell, e.g. "H3"
 * @returns {string}
 */
export function headingLevel(titleType, cellHeading = '') {
  const authored = pick(titleType, HEADING_LEVELS, '');
  if (authored) return authored;
  const tag = String(cellHeading).toLowerCase();
  if (tag === 'h6') return 'h5';
  return pick(tag, HEADING_LEVELS, DEFAULT_HEADING);
}

/**
 * One call to action. The CTA text wins over the link's own text; a CTA is shown only
 * with a safe link and a non-empty name (hasCta).
 * @param {Object<string, string>} raw Values by normalized key
 * @param {'primary'|'secondary'} prefix Which CTA
 * @param {string} defaultStyle The model default of its style
 * @returns {object} href, text, newWindow, variant ('primary' or 'secondary', the
 *   global button class), arrow (false for the "no arrow" styles), background, shape
 */
export function normalizeCta(raw, prefix, defaultStyle) {
  const style = pick(raw[`${prefix}ctastyle`], CTA_STYLES, defaultStyle);
  const text = String(raw[`${prefix}ctatext`] ?? '').trim();
  const linkText = String(raw[`${prefix}ctalinktext`] ?? '').trim();
  return {
    href: String(raw[`${prefix}cta`] ?? '').trim(),
    text: text || linkText,
    newWindow: pick(raw[`${prefix}ctatarget`], CTA_TARGETS, '') === 'new-window',
    variant: style.startsWith('secondary') ? 'secondary' : 'primary',
    arrow: !style.endsWith('-no-arrow'),
    background: pick(raw[`${prefix}ctabackground`], CTA_BACKGROUNDS, ''),
    shape: pick(raw[`${prefix}ctashape`], CTA_SHAPES, ''),
  };
}

/**
 * True when a CTA can render: a safe link and a name.
 * @param {{href: string, text: string}} cta
 * @returns {boolean}
 */
export function hasCta(cta) {
  return Boolean(cta.text && isSafeHref(cta.href));
}

/**
 * The classes of a CTA link: the global button classes plus the block-level
 * no-arrow, background and shape modifiers.
 * @param {object} cta From normalizeCta
 * @returns {string[]}
 */
export function ctaClassesOf(cta) {
  return ['button', cta.variant, cta.arrow ? '' : 'no-arrow', cta.background, cta.shape]
    .filter(Boolean);
}

/**
 * The block settings, every unknown or missing value replaced by its model default.
 * @param {Object<string, string>} raw Text values by normalized key
 * @param {{cellHeading?: string}} [context] Tag of a heading inside the title cell
 * @returns {object}
 */
export function normalizeConfig(raw = {}, { cellHeading = '' } = {}) {
  return {
    eyebrow: String(raw.eyebrow ?? '').trim(),
    title: String(raw.title ?? '').trim(),
    titleType: headingLevel(raw.titletype, cellHeading),
    titleHidden: toBoolean(raw.titlehidden, false),
    showDescription: toBoolean(raw.showdescription, true),
    titleWeight: pick(raw.titleweight, TITLE_WEIGHTS, ''),
    descriptionSize: pick(raw.descriptionsize, DESCRIPTION_SIZES, ''),
    primaryCta: normalizeCta(raw, 'primary', 'primary'),
    secondaryCta: normalizeCta(raw, 'secondary', 'secondary'),
    backgroundColor: pick(raw.backgroundcolor, BACKGROUND_COLORS, ''),
    backgroundImageAlt: String(raw.backgroundimagealt ?? '').trim(),
    imageAnimation: pick(raw.imageanimation, IMAGE_ANIMATIONS, ''),
    imageColour: pick(raw.imagecolour, IMAGE_COLOURS, ''),
  };
}

/**
 * The classes the settings add to the block. Both backgrounds are dark, so the block
 * always takes the global dark theme roles (theme-dark): light text and focus ring.
 * @param {object} config From normalizeConfig
 * @param {{hasBackgroundImage?: boolean}} [context]
 * @returns {string[]}
 */
export function blockClassesOf(config, { hasBackgroundImage = false } = {}) {
  return [
    'theme-dark',
    config.backgroundColor,
    config.imageAnimation,
    config.imageColour,
    hasBackgroundImage ? 'has-background-image' : '',
  ].filter(Boolean);
}

/**
 * The treatment an image is shown with: the block's Image color wins over the item's
 * Image treatment, unless it is Per image.
 * @param {string} itemTreatment The item's authored Image treatment
 * @param {string} imageColour The block's Image color
 * @returns {'black-white'|'normal'}
 */
export function effectiveTreatment(itemTreatment, imageColour) {
  if (imageColour === 'images-black-white') return 'black-white';
  if (imageColour === 'images-normal') return 'normal';
  return pick(itemTreatment, IMAGE_TREATMENTS, DEFAULT_TREATMENT);
}

/**
 * Splits the items into those that get a slot (with an image, in authoring order, at
 * most MAX_IMAGES), those without an image and those beyond MAX_IMAGES.
 * @template T
 * @param {T[]} items In authoring order
 * @param {(item: T) => boolean} hasImage
 * @returns {{placed: T[], missing: T[], extra: T[]}}
 */
export function assignSlots(items, hasImage) {
  const withImage = items.filter(hasImage);
  return {
    placed: withImage.slice(0, MAX_IMAGES),
    missing: items.filter((item) => !hasImage(item)),
    extra: withImage.slice(MAX_IMAGES),
  };
}
