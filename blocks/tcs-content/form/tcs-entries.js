/**
 * Form block, Saved Entries (Save Details) rules and state (site): Save Details is ready only
 * when every required field of the panel is filled in with a valid value; the saved entries of
 * a panel are kept here and sent as a list under the panel's Name (tcs-submit.js); the form
 * can't be sent with fewer than the panel's Minimum entries. Pure functions are unit tested in
 * test/blocks/tcs-content/form/tcs-entries.test.mjs.
 */
import { propOf } from './tcs-utils.js';

const store = new WeakMap();

/** True for a value that counts as filled in. */
export function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/**
 * True when Save Details can save: every required field is filled in and no field is invalid.
 * @param {{ required?: boolean, value?: *, valid?: boolean }[]} fields
 * @returns {boolean}
 */
export function entryReady(fields) {
  return fields.length > 0
    && fields.every((field) => field.valid !== false && (!field.required || isFilled(field.value)))
    && fields.some((field) => isFilled(field.value));
}

/** The Minimum entries of a Saved Entries panel (default 1, never below 0). */
export function minimumOf(fd) {
  const value = Number(propOf(fd, 'minEntries'));
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 1;
}

/**
 * The minimum problem of a panel, as { key, count }, or null.
 * @param {number} saved Saved entries
 * @param {number} minimum Minimum entries
 */
export function minimumProblem(saved, minimum) {
  return saved < minimum ? { key: 'repeaterMinimum', count: minimum } : null;
}

/** The saved entries of a panel element ([] when none). */
export function entriesOf(panel) {
  return store.get(panel) || [];
}

/** Replaces the saved entries of a panel element. */
export function setEntries(panel, entries) {
  store.set(panel, entries);
}

/** True for a field wrapper inside a Saved Entries panel. */
export function inSavedEntries(element) {
  return !!element?.closest?.('.saved-entries-panel');
}
