/**
 * Form block, Date Range rules (site): a Start date is today or later; an End date is after the
 * nearest Start date above it in the same panel (else today or later). Pure functions, unit
 * tested in test/blocks/tcs-content/form/tcs-dates.test.mjs; the Date Range component applies them.
 */

/**
 * A date as YYYY-MM-DD in local time.
 * @param {Date} date
 * @returns {string}
 */
export function toISODate(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * A YYYY-MM-DD value as a local Date, or null.
 * @param {string} value
 * @returns {Date|null}
 */
export function parseISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toISODate(date) === match[0] ? date : null;
}

/** The day after a YYYY-MM-DD value. */
export function nextDay(value) {
  const date = parseISODate(value);
  if (!date) return '';
  date.setDate(date.getDate() + 1);
  return toISODate(date);
}

/**
 * The first allowed day of a Date Range field.
 * @param {'start'|'end'} kind
 * @param {string} start The nearest Start date above an End date ('' when none)
 * @param {string} today Today, YYYY-MM-DD
 * @returns {string}
 */
export function minDateFor(kind, start, today) {
  if (kind === 'end' && parseISODate(start) && start >= today) return nextDay(start);
  return today;
}

/**
 * The problem of a Date Range value, as a placeholder key, or null.
 * @param {'start'|'end'} kind
 * @param {string} value The field's value
 * @param {string} start The nearest Start date (End dates)
 * @param {string} today Today, YYYY-MM-DD
 * @returns {null|'dateNotPast'|'dateAfterStart'}
 */
export function dateProblem(kind, value, start, today) {
  if (!parseISODate(value)) return null; // empty or not a date: the runtime's own checks
  if (kind === 'end' && parseISODate(start) && start >= today) {
    return value > start ? null : 'dateAfterStart';
  }
  return value >= today ? null : 'dateNotPast';
}

/**
 * The value of a date input as YYYY-MM-DD: with a display format the forms runtime shows the
 * formatted date and keeps the value in its `edit-value` attribute.
 * @param {HTMLInputElement} input
 * @returns {string}
 */
export function dateValueOf(input) {
  if (!input) return '';
  return input.hasAttribute('edit-value') ? input.getAttribute('edit-value') || '' : input.value;
}

/**
 * The kind of a Date Range field definition ('start' or 'end'), or '' for other fields.
 * @param {object} fd Field definition
 * @returns {''|'start'|'end'}
 */
export function dateRangeKind(fd) {
  if (fd?.[':type'] !== 'date-range' && fd?.properties?.['fd:viewType'] !== 'date-range') return '';
  return (fd?.properties?.dateRange ?? fd?.dateRange) === 'end' ? 'end' : 'start';
}
