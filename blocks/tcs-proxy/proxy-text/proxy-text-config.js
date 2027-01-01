/*
 * Proxy Text settings, style links, the on-page toolbar's entries and
 * word-animation helpers. Pure (no DOM), so Node can import them for unit tests.
 */

// Delay between two words, and the latest a word may start, so long texts don't wait
export const WORD_STAGGER_MS = 40;
export const MAX_WORD_DELAY_MS = 1200;

export const TEXT_WIDTHS = ['', 'space-right-block-25'];

// the spreadsheet's text colours: Text Colour (whole block) and style links
// (selected text, see styleOfLink)
export const TEXT_COLORS = ['black', 'grey-600', 'white', 'grey-200'];

// the spreadsheet's font types beyond paragraph and headings (Text Style), and
// its alignments (Left is the default). The Style tab sets them for the whole
// text; style links set them for selected text and its paragraph
export const TEXT_STYLES = ['display-1', 'display-2', 'display-3', 'body-1', 'body-2', 'body-3', 'label-1'];
export const TEXT_ALIGNMENTS = ['center', 'right'];

// a style link's alignment: Left too, as it overrides the Style tab's
export const LINK_ALIGNMENTS = ['left', 'center', 'right'];

// the query parameter that styles a real link (the link keeps its address)
export const STYLE_PARAM = 'tcs-style';

// the kinds of style a link carries, in the order they are written
const KINDS = Object.freeze({ style: TEXT_STYLES, color: TEXT_COLORS, align: LINK_ALIGNMENTS });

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
 * The styles a list of codes stands for, e.g. "display-3+grey-600" (codes
 * separated by +, comma or space; case-insensitive). Every code must be a
 * colour, text style or alignment, and at most one of each.
 * @param {string} text the codes
 * @returns {{ style?: string, color?: string, align?: string }|undefined}
 */
export function parseCodes(text) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(text ?? ''));
  } catch {
    return undefined;
  }
  const codes = decoded.toLowerCase().split(/[+,\s]+/).filter(Boolean);
  if (!codes.length) return undefined;
  const result = {};
  const valid = codes.every((code) => {
    const kind = Object.keys(KINDS).find((name) => KINDS[name].includes(code));
    if (!kind || result[kind]) return false;
    result[kind] = code;
    return true;
  });
  return valid ? result : undefined;
}

/**
 * The codes of a style, in a fixed order (text style, colour, alignment).
 * @param {{ style?: string, color?: string, align?: string }} codes
 * @returns {string} e.g. "display-3+grey-600", or "" for no style
 */
export function formatCodes(codes = {}) {
  return Object.keys(KINDS).map((kind) => codes[kind]).filter(Boolean).join('+');
}

/**
 * A style with some kinds changed: a value sets the kind, "" removes it.
 * @param {Object} codes the current style
 * @param {Object} changes e.g. { color: 'grey-600' } or { align: '' }
 * @returns {Object} the new style
 */
export function mergeCodes(codes = {}, changes = {}) {
  const result = { ...codes };
  Object.entries(changes).forEach(([kind, value]) => {
    if (!KINDS[kind]) return;
    if (value) result[kind] = value;
    else delete result[kind];
  });
  return result;
}

const HREF_PARTS = /^([^?#]*)(\?[^#]*)?(#.*)?$/;
const isStyleParam = (part) => part.split('=')[0].toLowerCase() === STYLE_PARAM;

/**
 * The style a link carries. Published rich text keeps links but no classes or
 * inline styles, so selected text is styled through its link:
 * - a style-only link, to codes instead of an address (#grey-600,
 *   #display-3+grey-600, #center, or this page's URL with them): the text is
 *   styled and is not a link (href "");
 * - a real link with a tcs-style parameter (https://www.tcs.com/page?tcs-style=grey-600):
 *   the link is styled and keeps its address without the parameter (href).
 * #anchor-* and other links carry no style.
 * @param {string} href the link's href attribute
 * @param {string} pageUrl the page URL
 * @returns {{ codes: Object, href: string }|undefined}
 */
export function styleOfLink(href, pageUrl) {
  const value = String(href ?? '').trim();
  const [, base = '', query = '', hash = ''] = HREF_PARTS.exec(value) || [];
  const params = query ? query.slice(1).split('&').filter(Boolean) : [];
  const own = params.filter(isStyleParam);
  if (own.length) {
    const codes = parseCodes(own[own.length - 1].split('=').slice(1).join('='));
    if (!codes) return undefined;
    const rest = params.filter((part) => !isStyleParam(part));
    return { codes, href: `${base}${rest.length ? `?${rest.join('&')}` : ''}${hash}` };
  }
  if (!hash) return undefined;
  if (!value.startsWith('#')) {
    try {
      const url = new URL(value, pageUrl);
      const page = new URL(pageUrl);
      if (url.origin !== page.origin || url.pathname !== page.pathname) return undefined;
    } catch {
      return undefined;
    }
  }
  const codes = parseCodes(hash.slice(1));
  return codes ? { codes, href: '' } : undefined;
}

/**
 * The href that gives a link a style. A style-only link (address "") becomes
 * #codes, or "" when no style is left (the caller removes the link); a real
 * link gets the tcs-style parameter, or loses it when no style is left.
 * @param {string} address the link's address without style ("" for style-only)
 * @param {Object} codes the style
 * @returns {string}
 */
export function hrefWithCodes(address, codes) {
  const text = formatCodes(codes);
  const value = String(address ?? '').trim();
  if (!value) return text ? `#${text}` : '';
  const [, base = '', query = '', hash = ''] = HREF_PARTS.exec(value) || [];
  const params = (query ? query.slice(1).split('&').filter(Boolean) : []).filter((part) => !isStyleParam(part));
  if (text) params.push(`${STYLE_PARAM}=${text}`);
  return `${base}${params.length ? `?${params.join('&')}` : ''}${hash}`;
}

/**
 * The colour a link stands for (see styleOfLink).
 * @param {string} href the link's href attribute
 * @param {string} pageUrl the page URL
 * @returns {string|undefined} a TEXT_COLORS entry
 */
export function colorOfLink(href, pageUrl) {
  return styleOfLink(href, pageUrl)?.codes.color;
}

// the on-page toolbar (Universal Editor only): one group per kind, each entry
// with its value ("" removes that kind); colours have Alt+Shift+digit keys
export const TOOLBAR = Object.freeze([
  {
    kind: 'color',
    label: 'Colour',
    entries: [
      { value: 'black', label: 'Black', key: '1' },
      { value: 'grey-600', label: 'Grey 600', key: '2' },
      { value: 'white', label: 'White', key: '3' },
      { value: 'grey-200', label: 'Grey 200', key: '4' },
      { value: '', label: 'Remove colour', key: '0' },
    ],
  },
  {
    kind: 'style',
    label: 'Text style',
    entries: [
      { value: 'display-1', label: 'Display 1', short: 'D1' },
      { value: 'display-2', label: 'Display 2', short: 'D2' },
      { value: 'display-3', label: 'Display 3', short: 'D3' },
      { value: 'body-1', label: 'Body 1', short: 'B1' },
      { value: 'body-2', label: 'Body 2', short: 'B2' },
      { value: 'body-3', label: 'Body 3', short: 'B3' },
      { value: 'label-1', label: 'Label 1', short: 'L1' },
      { value: '', label: 'Remove text style', short: 'Tx' },
    ],
  },
  {
    kind: 'align',
    label: 'Paragraph alignment',
    entries: [
      { value: 'left', label: 'Align left', short: 'Left' },
      { value: 'center', label: 'Align center', short: 'Center' },
      { value: 'right', label: 'Align right', short: 'Right' },
      { value: '', label: 'Remove alignment (use the Style tab)', short: 'Reset' },
    ],
  },
]);

/**
 * The colour entry a key press stands for: Alt+Shift plus a digit (read from
 * the physical key, as Alt+Shift changes the typed character on some layouts).
 * @param {{ altKey: boolean, shiftKey: boolean, ctrlKey: boolean,
 *   metaKey: boolean, code: string }} event a keydown event
 * @returns {{ kind: string, value: string, label: string }|undefined}
 */
export function toolbarEntryOfKey(event) {
  if (!event?.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return undefined;
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code || '')?.[1];
  const colors = TOOLBAR.find((group) => group.kind === 'color');
  const entry = colors.entries.find((item) => item.key === digit);
  return entry && { kind: colors.kind, value: entry.value, label: entry.label };
}

/**
 * Where the toolbar goes: centred above the selected text, below it when
 * there's no room above, and always inside the viewport.
 * @param {{ top: number, bottom: number, left: number, width: number }} rect
 *   the selection's box
 * @param {{ width: number, height: number }} size the toolbar's size
 * @param {{ width: number, height: number }} viewport the window size
 * @param {number} [gap] the space between the text and the toolbar
 * @returns {{ top: number, left: number }}
 */
export function toolbarPosition(rect, size, viewport, gap = 8) {
  const above = rect.top - size.height - gap;
  const below = Math.min(rect.bottom + gap, viewport.height - size.height - gap);
  const top = above >= gap ? above : below;
  const centred = rect.left + rect.width / 2 - size.width / 2;
  const left = Math.min(Math.max(centred, gap), Math.max(viewport.width - size.width - gap, gap));
  return { top: Math.round(Math.max(top, gap)), left: Math.round(left) };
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
