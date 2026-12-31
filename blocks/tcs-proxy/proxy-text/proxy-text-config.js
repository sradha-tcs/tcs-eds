/*
 * Proxy Text settings, colour links and word-animation helpers. Pure (no DOM),
 * so Node can import them for unit tests.
 */

// Delay between two words, and the latest a word may start, so long texts don't wait
export const WORD_STAGGER_MS = 40;
export const MAX_WORD_DELAY_MS = 1200;

export const TEXT_WIDTHS = ['', 'space-right-block-25'];

// the spreadsheet's text colours: Text Colour (whole block) and colour links
// (words linked to #black, #grey-600, #white or #grey-200)
export const TEXT_COLORS = ['black', 'grey-600', 'white', 'grey-200'];

// the spreadsheet's font types beyond paragraph and headings (Text Style), and
// its alignments (Left is the default): whole-block settings, as published
// rich text keeps no per-paragraph fonts or alignment
export const TEXT_STYLES = ['display-1', 'display-2', 'display-3', 'body-1', 'body-2', 'body-3', 'label-1'];
export const TEXT_ALIGNMENTS = ['center', 'right'];

export const DEFAULTS = Object.freeze({
  textAnimation: false,
  maxTextContentWidth: '',
  textColor: '',
  textStyle: '',
  textAlignment: '',
});

const loose = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Normalizes the authored Proxy Text settings.
 * @param {Object<string, string|boolean>} values authored key-value values
 * @returns {{ config: Object, warnings: string[] }}
 */
export function normalizeConfig(values = {}) {
  const config = { ...DEFAULTS };
  const warnings = [];
  const animation = values.textAnimation;
  if (animation !== undefined && animation !== '') {
    const enabled = typeof animation === 'boolean'
      ? animation
      : ['true', 'yes', 'on', 'textanimation'].includes(loose(animation));
    config.textAnimation = enabled;
  }
  const rawWidth = values.maxTextContentWidth;
  if (rawWidth !== undefined && String(rawWidth).trim() !== '') {
    const compact = loose(rawWidth);
    const match = compact.includes('rightspace30')
      ? 'space-right-block-25'
      : TEXT_WIDTHS.find((option) => loose(option) === compact);
    if (match === undefined) {
      warnings.push(`maxTextContentWidth "${rawWidth}" is not an option; using full width`);
    } else {
      config.maxTextContentWidth = match;
    }
  }
  const rawColor = values.textColor;
  if (rawColor !== undefined && String(rawColor).trim() !== '') {
    // "grey-600", "Grey 600" or the label "Grey 600 (#626262)"
    const compact = loose(rawColor);
    const color = TEXT_COLORS.find((option) => compact.startsWith(loose(option)));
    if (color === undefined) {
      warnings.push(`textColor "${rawColor}" is not an option; using the default colour`);
    } else {
      config.textColor = color;
    }
  }
  const rawStyle = values.textStyle;
  if (rawStyle !== undefined && String(rawStyle).trim() !== '') {
    // "display-1" or the label "Display 1"
    const style = TEXT_STYLES.find((option) => loose(option) === loose(rawStyle));
    if (style === undefined) {
      warnings.push(`textStyle "${rawStyle}" is not an option; using the default style`);
    } else {
      config.textStyle = style;
    }
  }
  const rawAlignment = values.textAlignment;
  if (rawAlignment !== undefined && String(rawAlignment).trim() !== '' && loose(rawAlignment) !== 'left') {
    const alignment = TEXT_ALIGNMENTS.find((option) => loose(option) === loose(rawAlignment));
    if (alignment === undefined) {
      warnings.push(`textAlignment "${rawAlignment}" is not an option; using left`);
    } else {
      config.textAlignment = alignment;
    }
  }
  return { config, warnings };
}

/**
 * The colour a link stands for: a link to #black, #grey-600, #white or
 * #grey-200 on this page colours its words instead of linking. Rich text
 * keeps no colour styles when published, but it keeps links.
 * @param {string} href the link's href attribute
 * @param {string} pageUrl the page URL
 * @returns {string|undefined} a TEXT_COLORS entry
 */
export function colorOfLink(href, pageUrl) {
  const value = String(href ?? '').trim();
  if (!value.includes('#')) return undefined;
  let url;
  let page;
  try {
    url = new URL(value, pageUrl);
    page = new URL(pageUrl);
  } catch {
    return undefined;
  }
  if (!value.startsWith('#') && (url.origin !== page.origin || url.pathname !== page.pathname)) {
    return undefined;
  }
  const name = decodeURIComponent(url.hash.slice(1)).toLowerCase();
  return TEXT_COLORS.includes(name) ? name : undefined;
}

/**
 * The setting a bare value stands for, for blocks rendered without key cells
 * (one value per row, as Proxy Texts added before key-value was set): a
 * true/false is Enable Text Animation, a width option is Maximum width, a
 * colour is Text Colour, a font type is Text Style, center/right is Alignment.
 * @param {string} value the row's only cell
 * @returns {string|undefined} textAnimation, maxTextContentWidth, textColor,
 *   textStyle or textAlignment
 */
export function settingOfValue(value) {
  const compact = loose(value);
  if (['true', 'false'].includes(compact)) return 'textAnimation';
  if (compact && normalizeConfig({ maxTextContentWidth: value }).warnings.length === 0) return 'maxTextContentWidth';
  if (TEXT_COLORS.some((option) => loose(option) === compact)) return 'textColor';
  if (TEXT_STYLES.some((option) => loose(option) === compact)) return 'textStyle';
  if (TEXT_ALIGNMENTS.some((option) => loose(option) === compact)) return 'textAlignment';
  return undefined;
}

/**
 * Splits a text into words and the whitespace between them, keeping both, so
 * the text reads the same once the words are wrapped.
 * @param {string} text the text of one text node
 * @returns {string[]} words and whitespace runs, in order
 */
export function splitWords(text) {
  return String(text ?? '').split(/(\s+)/).filter((token) => token !== '');
}

/**
 * True for a run of whitespace (kept as text, not animated).
 * @param {string} token one entry of splitWords()
 * @returns {boolean}
 */
export function isSpace(token) {
  return /^\s+$/.test(token);
}

/**
 * When a word starts to appear: one stagger step per word, capped.
 * @param {number} index the word's position in the block (0 = first)
 * @returns {number} delay in milliseconds
 */
export function wordDelay(index) {
  return Math.min(Math.max(0, index) * WORD_STAGGER_MS, MAX_WORD_DELAY_MS);
}

// the editor's colour palette for selected words: the TCS colours, then Remove
// colour; each has a keyboard shortcut (Alt+Shift+1..4, Alt+Shift+0)
export const PALETTE = Object.freeze([
  { color: 'black', label: 'Black', key: '1' },
  { color: 'grey-600', label: 'Grey 600', key: '2' },
  { color: 'white', label: 'White', key: '3' },
  { color: 'grey-200', label: 'Grey 200', key: '4' },
  { color: '', label: 'Remove colour', key: '0' },
]);

/**
 * The palette entry a key press stands for: Alt+Shift plus a digit (read from
 * the physical key, as Alt+Shift changes the typed character on some layouts).
 * @param {{ altKey: boolean, shiftKey: boolean, ctrlKey: boolean,
 *   metaKey: boolean, code: string }} event a keydown event
 * @returns {{ color: string, label: string, key: string }|undefined}
 */
export function paletteOfKey(event) {
  if (!event?.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return undefined;
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code || '')?.[1];
  return PALETTE.find((entry) => entry.key === digit);
}

/**
 * Where the palette goes: centred above the selected words, below them when
 * there's no room above, and always inside the viewport.
 * @param {{ top: number, bottom: number, left: number, width: number }} rect
 *   the selection's box
 * @param {{ width: number, height: number }} size the palette's size
 * @param {{ width: number, height: number }} viewport the window size
 * @param {number} [gap] the space between the words and the palette
 * @returns {{ top: number, left: number }}
 */
export function palettePosition(rect, size, viewport, gap = 8) {
  const above = rect.top - size.height - gap;
  const below = Math.min(rect.bottom + gap, viewport.height - size.height - gap);
  const top = above >= gap ? above : below;
  const centred = rect.left + rect.width / 2 - size.width / 2;
  const left = Math.min(Math.max(centred, gap), Math.max(viewport.width - size.width - gap, gap));
  return { top: Math.round(Math.max(top, gap)), left: Math.round(left) };
}
