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

/**
 * Title weight and Description size. Semibold (title-semibold) and Medium (title-16)
 * were the same as Default, so they are now the Default option; saved values fall
 * back to '' and look the same.
 */
export const TITLE_WEIGHTS = ['', 'title-regular'];
export const DESCRIPTION_SIZES = ['', 'title-18'];
/**
 * Mode: '' is Dark mode (the model default: a dark Background color, theme-dark),
 * mode-light is Light mode (light grey, theme-light).
 */
export const COLOR_MODES = ['', 'mode-light'];
/**
 * Background color, Dark mode only: '' is Dark (the model default, rgb(12 12 13) as the
 * sheet asks), bg-dark-blue is Dark Blue, bg-dark-green is Dark Green, bg-navy-color is
 * Navy. (Black and the old Dark, bg-dark, were the default colour, so they fall back to
 * '' on their own.)
 */
export const BACKGROUND_COLORS = ['', 'bg-dark-blue', 'bg-dark-green', 'bg-navy-color'];
/**
 * Saved Background colors that were light (Grey, and Light before it): the grey is now
 * Light mode, so a block saved with them and no Mode shows Light mode.
 */
const LIGHT_MODE_BACKGROUNDS = ['bg-grey', 'bg-light'];
/**
 * CTA background color: '' follows the Background color (the block CSS), cta-bg-dark-blue
 * is #0a2132, cta-bg-dark is #0c0c0d at 90%. Secondary Button CTAs only.
 */
export const CTA_BACKGROUND_COLORS = ['', 'cta-bg-dark-blue', 'cta-bg-dark'];
export const IMAGE_ANIMATIONS = ['', 'images-float', 'images-zigzag-parallax', 'images-parallax'];
/** The Image animation values whose images follow the scroll (the parallax). */
export const PARALLAX_ANIMATIONS = ['images-parallax', 'images-zigzag-parallax'];
/**
 * The Image animation values whose images float on their own, out of step (the
 * zig-zag); they play without end, so they get a pause / play button (WCAG 2.2.2).
 */
export const ZIGZAG_ANIMATIONS = ['images-float', 'images-zigzag-parallax'];
export const IMAGE_COLOURS = ['', 'images-normal', 'images-black-white'];
export const IMAGE_TREATMENTS = ['black-white', 'normal'];
export const DEFAULT_TREATMENT = 'black-white';

/**
 * The block's own properties, as normalized keys (normalizeKey). A key-value row
 * whose key is not listed is not a property: it is read as a Collage image item.
 */
export const CONFIG_KEYS = [
  'title', 'titletype', 'description',
  'primaryctatext', 'primarycta', 'primaryctatarget', 'primaryctastyle',
  'secondaryctatext', 'secondarycta', 'secondaryctatarget', 'secondaryctastyle',
  'titleweight', 'descriptionsize', 'colormode', 'backgroundcolor', 'ctabackgroundcolor',
  'backgroundimage', 'backgroundimagealt', 'textureimage',
  'imageanimation', 'imagecolour',
];

/**
 * Properties removed from the model (eyebrow, hide title, show description, CTA
 * background, CTA shape). Content saved before the removal may still deliver them:
 * they are recognised, so they are not mistaken for Collage image items, and ignored.
 */
export const RETIRED_KEYS = [
  'eyebrow', 'titlehidden', 'showdescription',
  'primaryctabackground', 'primaryctashape',
  'secondaryctabackground', 'secondaryctashape',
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
  const key = normalizeKey(name);
  return CONFIG_KEYS.includes(key) || RETIRED_KEYS.includes(key);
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

/** Link protocols a CTA may use; relative links resolve to the base below (https:). */
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

/**
 * Base for resolving relative links. Only the protocol of the result is used, so any
 * https origin works; a fixed one keeps the function pure (no window, Node can test it).
 */
const RESOLVE_BASE = 'https://example.invalid/';

/**
 * True for a link a CTA may use: relative, a fragment or query, or an http(s),
 * mailto or tel URL. Rejects other schemes such as javascript: and data:.
 * The link is parsed as the browser parses it (the URL parser drops tabs and line
 * breaks and trims leading control characters), so "java\nscript:" can't slip through.
 * @param {string} href
 * @returns {boolean}
 */
export function isSafeHref(href) {
  const value = String(href ?? '').trim();
  if (!value) return false;
  try {
    return SAFE_PROTOCOLS.includes(new URL(value, RESOLVE_BASE).protocol);
  } catch {
    return false;
  }
}

/** File types a linked image may have. */
const IMAGE_EXTENSION = /\.(avif|gif|jpe?g|png|svg|webp)$/i;

/** Path parts of AEM Assets and Dynamic Media delivery URLs, which may have no extension. */
const ASSET_PATHS = ['/content/dam/', '/adobe/assets/', '/is/image/'];

/**
 * Parses an image address as the browser does, or returns null when it can't be read.
 * @param {string} src
 * @returns {URL|null}
 */
function parseImageUrl(src) {
  const value = String(src ?? '').trim();
  if (!value) return null;
  try {
    return new URL(value, RESOLVE_BASE);
  } catch {
    return null;
  }
}

/**
 * True for an <img> src the block can show: any address the browser can read.
 * @param {string} src
 * @returns {boolean}
 */
export function isUsableImageSrc(src) {
  return parseImageUrl(src) !== null;
}

/**
 * True for a link that delivers an image: an http(s) URL to an image file, or to an
 * AEM Assets or Dynamic Media asset (DAM path, Dynamic Media with OpenAPI, Scene7).
 * A link to a page is not an image, so an item made of one counts as missing its image.
 * @param {string} href
 * @returns {boolean}
 */
export function isImageHref(href) {
  const url = parseImageUrl(href);
  if (!url || !['http:', 'https:'].includes(url.protocol)) return false;
  const path = url.pathname;
  return IMAGE_EXTENSION.test(path) || ASSET_PATHS.some((part) => path.includes(part));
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
 *   global button class), arrow (false for the "no arrow" styles)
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
 * The classes of a CTA link: the global button classes plus the no-arrow modifier.
 * @param {object} cta From normalizeCta
 * @returns {string[]}
 */
export function ctaClassesOf(cta) {
  return ['button', cta.variant, cta.arrow ? '' : 'no-arrow'].filter(Boolean);
}

/**
 * The Mode: the authored one, else Light mode for a block saved with a light
 * Background color before Mode existed, else Dark mode ('').
 * @param {Object<string, string>} raw Text values by normalized key
 * @returns {string}
 */
function colorModeOf(raw) {
  const mode = pick(raw.colormode, COLOR_MODES, '');
  if (mode) return mode;
  return pick(raw.backgroundcolor, LIGHT_MODE_BACKGROUNDS, '') ? 'mode-light' : '';
}

/**
 * The block settings, every unknown or missing value replaced by its model default.
 * @param {Object<string, string>} raw Text values by normalized key
 * @param {{cellHeading?: string}} [context] Tag of a heading inside the title cell
 * @returns {object}
 */
export function normalizeConfig(raw = {}, { cellHeading = '' } = {}) {
  const colorMode = colorModeOf(raw);
  return {
    title: String(raw.title ?? '').trim(),
    titleType: headingLevel(raw.titletype, cellHeading),
    titleWeight: pick(raw.titleweight, TITLE_WEIGHTS, ''),
    descriptionSize: pick(raw.descriptionsize, DESCRIPTION_SIZES, ''),
    primaryCta: normalizeCta(raw, 'primary', 'primary'),
    secondaryCta: normalizeCta(raw, 'secondary', 'secondary'),
    colorMode,
    // Light mode has one background (light grey): the Background color is Dark mode only
    backgroundColor: colorMode ? '' : pick(raw.backgroundcolor, BACKGROUND_COLORS, ''),
    ctaBackgroundColor: pick(raw.ctabackgroundcolor, CTA_BACKGROUND_COLORS, ''),
    backgroundImageAlt: String(raw.backgroundimagealt ?? '').trim(),
    imageAnimation: pick(raw.imageanimation, IMAGE_ANIMATIONS, ''),
    imageColour: pick(raw.imagecolour, IMAGE_COLOURS, ''),
  };
}

/**
 * The global theme of a Mode: Light mode takes the light colour roles (theme-light),
 * Dark mode the dark ones (theme-dark: light text, buttons and focus ring). Set on the
 * block itself, so it doesn't follow its section's Style Mode.
 * @param {string} colorMode From normalizeConfig
 * @returns {'theme-light'|'theme-dark'}
 */
export function themeOf(colorMode) {
  return colorMode === 'mode-light' ? 'theme-light' : 'theme-dark';
}

/**
 * The classes the settings and the authored images add to the block.
 * has-photos: at least one collage image is placed, so the block keeps the collage
 * height even without text.
 * @param {object} config From normalizeConfig
 * @param {{hasBackgroundImage?: boolean, hasPhotos?: boolean}} [context]
 * @returns {string[]}
 */
export function blockClassesOf(config, { hasBackgroundImage = false, hasPhotos = false } = {}) {
  return [
    themeOf(config.colorMode),
    config.backgroundColor,
    config.ctaBackgroundColor,
    config.imageAnimation,
    config.imageColour,
    hasBackgroundImage ? 'has-background-image' : '',
    hasPhotos ? 'has-photos' : '',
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

/* =============================================================== animation */

/**
 * True when the block's Image animation moves the images with the scroll.
 * @param {string} imageAnimation From normalizeConfig
 * @returns {boolean}
 */
export function hasParallax(imageAnimation) {
  return PARALLAX_ANIMATIONS.includes(imageAnimation);
}

/**
 * How far the block has travelled through the viewport: -1 as its top enters at the
 * bottom, 0 when it is centred, 1 as its bottom leaves at the top (clamped). It moves
 * linearly with the scroll, as the CSS view timeline's "cover" range does, so the
 * scripted fallback and the native scroll-driven animation give the same movement.
 * @param {number} top The block's top, relative to the viewport (px)
 * @param {number} height The block's height (px)
 * @param {number} viewportHeight (px)
 * @returns {number}
 */
export function scrollProgress(top, height, viewportHeight) {
  const travel = (viewportHeight + height) / 2;
  if (!(travel > 0)) return 0;
  const offsetFromCentre = viewportHeight / 2 - (top + height / 2);
  return Math.min(1, Math.max(-1, offsetFromCentre / travel));
}

/**
 * Whether an Image animation floats the images on its own (Zig-zag animation, and
 * Zig-zag animation + parallax movement).
 * @param {string} imageAnimation a normalized Image animation value
 * @returns {boolean}
 */
export function hasZigzag(imageAnimation) {
  return ZIGZAG_ANIMATIONS.includes(imageAnimation);
}
