/**
 * Form block, Dropdown List Alignment (site property `dropdownAlignment`: Left, Center, Right):
 * where a dropdown narrower than the row (its Column Span) sits, from 600px. Left keeps the
 * grid's flow; Center and Right put the dropdown on a row of its own.
 */
import { propOf, spanOfElement } from './tcs-utils.js';

export const ALIGNMENTS = ['left', 'center', 'right'];

/**
 * The alignment of a field definition (`left` when unset or unknown).
 * @param {object} fd
 * @returns {string}
 */
export function alignmentOf(fd) {
  const value = String(propOf(fd, 'dropdownAlignment') ?? '').trim().toLowerCase();
  return ALIGNMENTS.includes(value) ? value : 'left';
}

/**
 * The alignment class of a dropdown with a span, or '' when none applies (Left, or full width).
 * @param {string} alignment
 * @param {number} span Column Span, 1 to 12
 * @returns {string}
 */
export function alignmentClass(alignment, span) {
  if (alignment === 'left' || !(span < 12)) return '';
  return `form-align-${alignment}`;
}

/**
 * Applies a dropdown's alignment to its rendered wrapper.
 * @param {HTMLElement} wrapper
 * @param {object} fd
 */
export function alignField(wrapper, fd) {
  if (fd?.fieldType !== 'drop-down') return;
  const span = spanOfElement(wrapper);
  const className = alignmentClass(alignmentOf(fd), span);
  if (!className) return;
  wrapper.classList.add(className);
  wrapper.style.setProperty('--form-field-span', span);
}
