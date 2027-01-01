/**
 * Form block, field alignment (site):
 * - Dropdown List Alignment (`dropdownAlignment`: Left, Center, Right): where a dropdown
 *   narrower than the row (its Column Span) sits, from 600px. Left keeps the grid's flow;
 *   Center and Right put the dropdown on a row of its own.
 * - Contact Card alignment (`cardAlignment`: Left, Right), from 600px: Left (default) starts the
 *   card on a row of its own at the left edge; Right ends it at the row's right edge (beside
 *   the dropdown before it when both fit); its lines stay left aligned.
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
 * The alignment of a Contact Card definition (`left` when unset or unknown).
 * @param {object} fd
 * @returns {'left'|'right'}
 */
export function cardAlignmentOf(fd) {
  const value = String(propOf(fd, 'cardAlignment') ?? '').trim().toLowerCase();
  return value === 'right' ? 'right' : 'left';
}

/**
 * Applies a dropdown's or a Contact Card's alignment to its rendered wrapper.
 * @param {HTMLElement} wrapper
 * @param {object} fd
 */
export function alignField(wrapper, fd) {
  if (fd?.[':type'] === 'contact-card') {
    const right = cardAlignmentOf(fd) === 'right';
    wrapper.classList.toggle('form-card-right', right);
    if (right) wrapper.style.setProperty('--form-field-span', spanOfElement(wrapper));
    else wrapper.style.removeProperty('--form-field-span');
    return;
  }
  if (fd?.fieldType !== 'drop-down') return;
  const span = spanOfElement(wrapper);
  const className = alignmentClass(alignmentOf(fd), span);
  if (!className) return;
  wrapper.classList.add(className);
  wrapper.style.setProperty('--form-field-span', span);
}
