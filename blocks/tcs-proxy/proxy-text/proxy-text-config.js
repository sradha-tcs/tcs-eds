/*
 * Proxy Text helpers for the word-by-word text animation. Pure (no DOM), so
 * Node can import them for unit tests.
 */

// Delay between two words, and the latest a word may start, so long texts don't wait
export const WORD_STAGGER_MS = 40;
export const MAX_WORD_DELAY_MS = 1200;

export const TEXT_WIDTHS = ['', 'space-right-block-25'];

export const DEFAULTS = Object.freeze({
  textAnimation: false,
  maxTextContentWidth: '',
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
  return { config, warnings };
}

/**
 * The setting a bare value stands for, for blocks rendered without key cells
 * (one value per row, as Proxy Texts added before key-value was set): a
 * true/false is Enable Text Animation, a width option is Maximum width.
 * @param {string} value the row's only cell
 * @returns {'textAnimation'|'maxTextContentWidth'|undefined}
 */
export function settingOfValue(value) {
  const compact = loose(value);
  if (['true', 'false'].includes(compact)) return 'textAnimation';
  if (compact && normalizeConfig({ maxTextContentWidth: value }).warnings.length === 0) return 'maxTextContentWidth';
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
