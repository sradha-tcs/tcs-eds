import { isEditor } from '../../../scripts/scripts.js';
import { readColumn } from '../column-break/column-break.js';

/*
 * Columns Container: the synthetic block of a Columns Container section
 * (columns-sections.js builds it from the section's content). Each Column Break
 * starts a column; the components after it, up to the next Column Break, are
 * the column's content (default content and blocks, as in a section). Content
 * before the first Column Break is a column of its own.
 *
 * Layout classes (set from the section's Layout tab):
 *   per-row-1 … per-row-4   Columns per row (Automatic: as many as there are, at most 4)
 *   gap-none|small|medium|large|xlarge
 *   align-top|middle|bottom|stretch
 *   from-tablet|desktop     Side by side from 37.5rem | 75rem (default for new containers;
 *                           "large" = desktop)
 *
 * A column is a plain element, not a block: its Column Break stays in it as its
 * first child (the column's label in the editor, hidden on the page), so editor
 * updates of the components in a column find their own block. The Column Break's
 * Anchor ID and Hide block move to the column.
 *
 * Content contract: the wrappers of the section's content (section > div).
 * Runs once per element (loadBlock status guard); a second call finds columns
 * (or the hint of an empty container) only and leaves them unchanged.
 */

const MAX_COLUMNS = 4;
const ANCHOR_CLASS = /^anchor-[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Columns per row: the chosen value, else as many as there are columns (max 4).
 * @param {Element} block
 * @param {number} count The number of columns
 * @returns {number}
 */
export function perRow(block, count) {
  const chosen = Number([...block.classList].find((name) => /^per-row-[1-4]$/.test(name))?.slice(8));
  return chosen || Math.min(count, MAX_COLUMNS) || 1;
}

/**
 * A column for a Column Break (no marker: the content before the first one).
 * @param {Element|null} marker The Column Break block
 * @returns {HTMLDivElement}
 */
function createColumn(marker) {
  const column = document.createElement('div');
  column.className = 'columns-container-column';
  if (!marker) return column;
  readColumn(marker);
  if (marker.classList.contains('hide-block')) column.classList.add('hide-block');
  const anchor = [...marker.classList].find((name) => ANCHOR_CLASS.test(name));
  if (anchor) {
    // the column gets the id, not the hidden marker (loadBlock would give it to the marker)
    marker.classList.remove(anchor);
    if (marker.id === anchor) marker.removeAttribute('id');
    if (!document.getElementById(anchor)) column.id = anchor;
  }
  return column;
}

function hint(text) {
  const p = document.createElement('p');
  p.className = 'columns-container-hint';
  p.textContent = text;
  return p;
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  // already decorated: columns, or the hint of a container without content
  if (block.querySelector(':scope > :is(.columns-container-column, .columns-container-hint)')) return;
  const columns = [];
  [...block.children].forEach((wrapper) => {
    const marker = wrapper.querySelector(':scope > .column-break');
    if (marker || !columns.length) columns.push(createColumn(marker));
    // the Column Break (in its wrapper) is the column's first child, then its content
    columns[columns.length - 1].append(wrapper);
  });

  columns.forEach((column) => {
    const hasContent = [...column.children]
      .some((child) => !child.querySelector(':scope > .column-break'));
    if (hasContent) return;
    // an empty column: hidden on the page (no gap in the grid), a hint in the editor
    column.classList.add('is-empty');
    column.append(hint('Add the components of this column after it.'));
  });

  // Automatic counts the columns that show: all of them in the editor
  const shown = isEditor() ? columns : columns.filter((c) => !c.classList.contains('is-empty'));
  block.classList.add(`columns-container-${perRow(block, shown.length)}`);
  block.replaceChildren(...columns);
  if (!columns.length) {
    block.append(hint('Add a Column Break, then the components of the column after it.'));
  }
}
