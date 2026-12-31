/*
 * Checks a visitor's question before it is sent. Pure functions.
 */

export const MAX_PROMPT_LENGTH = 2000;

/** Han, Hiragana, Katakana and Hangul: one character can be a whole word. */
const IDEOGRAPHIC = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/**
 * True when a question has some meaning: at least one letter and, unless it is written
 * in an ideographic script, at least two different letters or digits.
 * "A", "123", "?" and "aaaa" are not meaningful; "AI", "5G" and "云" are.
 * @param {string} prompt
 * @returns {boolean}
 */
export function isMeaningful(prompt) {
  const text = String(prompt || '');
  if (!/\p{L}/u.test(text)) return false;
  if (IDEOGRAPHIC.test(text)) return true;
  const characters = (text.toLowerCase().match(/[\p{L}\p{N}]/gu) || []);
  return characters.length >= 2 && new Set(characters).size > 1;
}

/**
 * Why a question can't be sent.
 * @param {string} prompt
 * @returns {''|'empty'|'too-long'|'unclear'} '' when it can be sent
 */
export function validatePrompt(prompt) {
  const text = String(prompt || '').trim();
  if (!text) return 'empty';
  if (text.length > MAX_PROMPT_LENGTH) return 'too-long';
  if (!isMeaningful(text)) return 'unclear';
  return '';
}
