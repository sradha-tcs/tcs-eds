/*
 * Quote settings: the authored key-value properties normalized into a safe
 * configuration, and the block classes that style it. Pure (no DOM), so Node
 * can import it (node --test).
 *
 * Every value comes from a controlled list, so no authored text ever becomes a
 * class name; unknown values fall back to the default with a warning.
 */

export const IMAGE_POSITIONS = ['right', 'left'];
export const MOBILE_POSITIONS = ['top', 'bottom'];
/** BG Color option → global theme class that sets the colour roles (global.css) */
export const BACKGROUNDS = {
  'bg-white': 'theme-light',
  'bg-grey': 'theme-light',
  'bg-dark': 'theme-dark',
};
/** Motion Speed: "" is Medium (the global 600ms of block-options.css) */
export const MOTION_SPEEDS = ['', 'motion-fast', 'motion-slow'];
/** Animation Trigger: "" is On Scroll / Viewport Entry (the global behaviour) */
export const ANIMATION_TRIGGERS = ['', 'motion-on-load'];

export const DEFAULTS = {
  /** Display Quotes (toggle): the card's quotation marks; on when the row is missing */
  displayQuotes: true,
  imagePosition: 'right',
  imagePositionMobile: 'top',
  bgColor: 'bg-white',
  motionSpeed: '',
  animationTrigger: '',
};

/** toggle (boolean) settings; the others are lists of allowed values */
const FLAGS = ['displayQuotes'];
const YES = ['true', 'yes', 'on', '1'];
const NO = ['false', 'no', 'off', '0'];

/**
 * A toggle value: the key-value block delivers it as text ("true" / "false").
 * @param {unknown} value e.g. true, "true", "False", "off"
 * @param {boolean} fallback used for missing, empty and unknown values
 * @returns {boolean}
 */
export function flag(value, fallback) {
  if (typeof value === 'boolean') return value;
  const text = String(value ?? '').trim().toLowerCase();
  if (YES.includes(text)) return true;
  if (NO.includes(text)) return false;
  return fallback;
}

const ALLOWED = {
  imagePosition: IMAGE_POSITIONS,
  imagePositionMobile: MOBILE_POSITIONS,
  bgColor: Object.keys(BACKGROUNDS),
  motionSpeed: MOTION_SPEEDS,
  animationTrigger: ANIMATION_TRIGGERS,
};

/** normalized property name ("imagePositionMobile", "Image position mobile") → setting */
const SETTINGS = Object.fromEntries(
  Object.keys(DEFAULTS).map((name) => [name.toLowerCase(), name]),
);

/**
 * A property name in the form used for lookups: lower case, letters and digits only.
 * @param {string} name e.g. "authorName" or "Quote Author Name"
 * @returns {string} e.g. "authorname"
 */
export function normalizeKey(name) {
  return String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * The setting an authored property name belongs to.
 * @param {string} name e.g. "imagePosition"
 * @returns {string|undefined} e.g. "imagePosition"; undefined for other properties
 */
export function settingOf(name) {
  return SETTINGS[normalizeKey(name)];
}

/**
 * The Quote settings from the authored option properties.
 * @param {Object<string, string>} raw property name → text value
 * @returns {{ config: typeof DEFAULTS, warnings: string[] }}
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULTS };
  const warnings = [];
  Object.entries(raw).forEach(([name, value]) => {
    const setting = settingOf(name);
    if (!setting) return;
    const text = String(value ?? '').trim().toLowerCase();
    if (!text) return;
    if (FLAGS.includes(setting)) {
      const on = flag(text, null);
      if (on === null) {
        warnings.push(`Quote: "${value}" is not a valid ${setting}; using "${DEFAULTS[setting]}".`);
      } else {
        config[setting] = on;
      }
    } else if (ALLOWED[setting].includes(text)) {
      config[setting] = text;
    } else {
      warnings.push(`Quote: "${value}" is not a valid ${setting}; using "${DEFAULTS[setting] || 'default'}".`);
    }
  });
  return { config, warnings };
}

/**
 * The block classes for a configuration: layout, BG Color with the global
 * theme that matches it (the whole block takes the colour, as the Figma frame
 * does, and its text keeps its contrast), and motion.
 * @param {typeof DEFAULTS} config from normalizeConfig()
 * @param {{ hasImage?: boolean }} [state]
 * @returns {string[]}
 */
export function classesOf(config, { hasImage = false } = {}) {
  const classes = [
    hasImage ? 'quote-has-image' : 'quote-no-image',
    `quote-image-${config.imagePosition}`,
    `quote-image-mobile-${config.imagePositionMobile}`,
    config.bgColor,
    BACKGROUNDS[config.bgColor],
  ];
  if (config.motionSpeed) classes.push(config.motionSpeed);
  if (config.animationTrigger) classes.push(config.animationTrigger);
  return classes;
}

/**
 * The quote card classes: quote-has-marks when the card shows its quotation
 * marks (the quote has text and Display Quotes is on). Without it the card
 * reserves no mark columns. BG Color is on the block (classesOf); the card
 * takes the same colour from it in CSS.
 * @param {typeof DEFAULTS} config from normalizeConfig()
 * @param {{ hasText?: boolean }} [state] hasText: the quote has text
 * @returns {string[]}
 */
export function cardClassesOf(config, { hasText = false } = {}) {
  const classes = [];
  if (hasText && config.displayQuotes !== false) classes.push('quote-has-marks');
  return classes;
}

/** double quotation marks an author may type around a quote (the card adds its own) */
const QUOTE_MARKS = '"\u201C\u201D\u201E\u201F\u00AB\u00BB\u275D\u275E\u301D\u301E\u301F';
const LEADING_MARKS = new RegExp(`^(\\s*)[${QUOTE_MARKS}]+\\s*`);
const TRAILING_MARKS = new RegExp(`\\s*[${QUOTE_MARKS}]+(\\s*)$`);

/**
 * Text without the double quotation marks an author typed at its start.
 * Single quotes and apostrophes are kept.
 * @param {string} text the first text of the quote
 * @returns {string}
 */
export function trimLeadingQuoteMarks(text) {
  return String(text ?? '').replace(LEADING_MARKS, '$1');
}

/**
 * Text without the double quotation marks an author typed at its end.
 * @param {string} text the last text of the quote
 * @returns {string}
 */
export function trimTrailingQuoteMarks(text) {
  return String(text ?? '').replace(TRAILING_MARKS, '$1');
}

/**
 * True when an alt text is only the image's file name (an automatic value, not
 * a description), e.g. "team-photo.jpg" or "team-photo" for …/team-photo.jpg.
 * @param {string} alt
 * @param {string} src the image URL
 * @returns {boolean}
 */
export function isFileNameAlt(alt, src) {
  const text = String(alt ?? '').trim().toLowerCase();
  if (!text) return false;
  let file = '';
  try {
    file = decodeURIComponent(new URL(src, 'https://localhost/').pathname.split('/').pop() || '');
  } catch {
    return false;
  }
  file = file.toLowerCase();
  if (!file) return false;
  const base = file.replace(/\.[a-z0-9]+$/, '');
  return text === file || text === base;
}
