/**
 * Form block, Score rules (site): a number with a unit, CGPA from 0 to 10, Percentage from 0 to
 * 100. Pure functions, unit tested in test/blocks/tcs-content/form/tcs-score.test.mjs; the
 * Score component and the Saved Entries cards use them.
 */

/** The ranges of the known units (lower case); other units are not range checked. */
export const UNIT_RANGES = {
  cgpa: { min: 0, max: 10, message: 'fieldCgpa' },
  percentage: { min: 0, max: 100, message: 'fieldPercentage' },
};

export const DEFAULT_UNITS = 'CGPA, Percentage';

/**
 * The units of a Score field (its comma separated Units), without empty or repeated ones.
 * @param {string} value Authored units
 * @returns {string[]}
 */
export function unitsOf(value) {
  const units = String(value ?? '').split(',').map((unit) => unit.trim()).filter(Boolean);
  const key = (unit) => unit.toLowerCase();
  const firstIndex = (unit) => units.findIndex((other) => key(other) === key(unit));
  const unique = units.filter((unit, index) => firstIndex(unit) === index);
  return unique.length ? unique : unitsOf(DEFAULT_UNITS);
}

/** The range of a unit ({ min, max, message }) or null. */
export function rangeOf(unit) {
  return UNIT_RANGES[String(unit ?? '').trim().toLowerCase()] || null;
}

/**
 * The problem of a score, as a placeholder key, or null (empty values are the runtime's).
 * @param {string|number} value
 * @param {string} unit
 * @returns {null|string}
 */
export function scoreProblem(value, unit) {
  if (value === '' || value === null || value === undefined) return null;
  const range = rangeOf(unit);
  if (!range) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < range.min || number > range.max) return range.message;
  return null;
}

/**
 * A score for a summary: `9.2 CGPA`, `93.1%`.
 * @param {string|number} value
 * @param {string} unit
 * @returns {string}
 */
export function formatScore(value, unit) {
  if (value === '' || value === null || value === undefined) return '';
  if (String(unit).trim().toLowerCase() === 'percentage') return `${value}%`;
  return unit ? `${value} ${String(unit).trim().toUpperCase()}` : String(value);
}

/** The data key of a Score's unit: `{Name}Unit`. */
export function unitKey(name) {
  return `${name}Unit`;
}
