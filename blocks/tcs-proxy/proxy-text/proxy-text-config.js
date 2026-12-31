/*
 * Proxy Text helpers for the word-by-word text animation. Pure (no DOM), so
 * Node can import them for unit tests.
 */

// Delay between two words, and the latest a word may start, so long texts don't wait
export const WORD_STAGGER_MS = 40;
export const MAX_WORD_DELAY_MS = 1200;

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
