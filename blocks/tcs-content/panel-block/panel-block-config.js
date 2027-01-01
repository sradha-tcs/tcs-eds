/*
 * Panel Block configuration: the authored values (cell text) normalised into a
 * safe configuration. Pure (no DOM), so Node can import it (node --test).
 *
 * Every option comes from a controlled list, so no authored text ever becomes a
 * class name; unknown or missing values fall back to the defaults. Stored values
 * follow the authoring model (_panel-block.json).
 */

export const VARIANTS = ['tabs', 'accordion'];
export const ORIENTATIONS = ['horizontal', 'vertical'];
export const DEFAULT_VARIANT = 'tabs';
export const DEFAULT_ORIENTATION = 'horizontal';

/** Earlier stored values still read correctly: "accordian" (the first model value). */
const ALIASES = new Map([['accordian', 'accordion']]);

/** Panel ID rule of the Description field (without the optional leading #). */
const PANEL_ID = /^[a-z0-9][a-z0-9-]*$/;

/**
 * The block settings from the text of its single-cell rows, in authoring order:
 * Label, Panel Type, Orientation. With all three rows present they are read by
 * position; otherwise Panel Type and Orientation are recognised by their value
 * and the remaining row is the Label.
 * @param {string[]} values Trimmed text of the block's single-cell rows
 * @returns {{ label: string, variant: string, orientation: string }}
 */
export function resolveConfig(values = []) {
  const clean = values.map((value) => (value ?? '').trim());
  const lower = (value) => ALIASES.get(value.toLowerCase()) ?? value.toLowerCase();
  let label = '';
  let variant = '';
  let orientation = '';
  if (clean.length >= 3) {
    [label, variant, orientation] = clean;
  } else {
    clean.forEach((value) => {
      if (!variant && VARIANTS.includes(lower(value))) variant = value;
      else if (!orientation && ORIENTATIONS.includes(lower(value))) orientation = value;
      else if (!label) label = value;
    });
  }
  const pick = (value, list, fallback) => (list.includes(lower(value)) ? lower(value) : fallback);
  return {
    label,
    variant: pick(variant, VARIANTS, DEFAULT_VARIANT),
    orientation: pick(orientation, ORIENTATIONS, DEFAULT_ORIENTATION),
  };
}

/**
 * Whether the Active Panel toggle is on ("true", any case).
 * @param {string} [text] Cell text
 * @returns {boolean}
 */
export function isActive(text) {
  return (text ?? '').trim().toLowerCase() === 'true';
}

/**
 * The authored panel ID without its optional leading "#", or "" when it is
 * empty or doesn't follow the field's rule.
 * @param {string} [text] Cell text of the Description field
 * @returns {string}
 */
export function normalizePanelId(text) {
  const id = (text ?? '').trim().replace(/^#/, '');
  return PANEL_ID.test(id) ? id : '';
}

/**
 * A unique ID: the base, else the base with the first free suffix -2, -3, …
 * @param {string} base The wanted ID (non-empty)
 * @param {(id: string) => boolean} isTaken Whether an ID is already used
 * @returns {string}
 */
export function uniqueId(base, isTaken) {
  if (!isTaken(base)) return base;
  let n = 2;
  while (isTaken(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/**
 * The item shown or opened first: the one the URL hash names, else the first
 * item with Active Panel on, else the first item.
 * @param {{ id: string, active: boolean }[]} items The block's items, in order
 * @param {string} [hashId] The URL hash without "#"
 * @returns {number} The item index, or -1 when there are no items
 */
export function initialIndex(items, hashId = '') {
  if (!items.length) return -1;
  const fromHash = hashId ? items.findIndex((item) => item.id === hashId) : -1;
  if (fromHash >= 0) return fromHash;
  const active = items.findIndex((item) => item.active);
  return active >= 0 ? active : 0;
}

/**
 * The tab to move to for a key press in the tab list (wrapping at both ends).
 * Horizontal tab lists use Left/Right, vertical ones Up/Down; Home/End always.
 * @param {string} key KeyboardEvent.key
 * @param {number} current The focused tab's index
 * @param {number} count The number of tabs
 * @param {string} orientation "horizontal" or "vertical"
 * @returns {number} The new index, or -1 when the key doesn't move focus
 */
export function nextTabIndex(key, current, count, orientation) {
  if (count < 1) return -1;
  const [prev, next] = orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
  if (key === prev) return (current - 1 + count) % count;
  if (key === next) return (current + 1) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return -1;
}
