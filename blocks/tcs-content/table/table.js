/*
 * Table: turns the authored rows into a native <table> (_table.json).
 *
 * Authored structure (one div row per authored item, one cell per field):
 *   [Caption]                                 block field, one cell (optional)
 *   [Column 1][Column 2][Column 3][Column 4]  one row per Table Row (rich text)
 *
 * The table has as many columns as the right-most column that has content in any
 * row, so authors leave Column 3 and 4 empty for a 2-column table. The first row is
 * the header row (th scope="col") unless "No header row" is chosen; "First column as
 * row headers" makes the first cell of each body row a th scope="row".
 * Narrow screens scroll the table sideways inside a labelled region that becomes
 * keyboard-focusable only while it scrolls (WCAG 1.4.10, 2.1.1).
 */
import { moveInstrumentation } from '../../../scripts/scripts.js';

const MAX_COLUMNS = 4;
const FALLBACK_LABEL = 'Table';
let tableCount = 0;

/**
 * Whether a cell has anything to show.
 * @param {Element} cell An authored cell
 * @returns {boolean}
 */
function hasContent(cell) {
  return !!(cell && (cell.textContent.trim() || cell.querySelector('img, picture, svg, a, iframe')));
}

/**
 * Number of columns: the right-most column with content in any row (at least 1).
 * @param {Element[][]} rows The authored cells, row by row
 * @returns {number}
 */
function columnCount(rows) {
  return rows.reduce((count, cells) => {
    const last = cells.slice(0, MAX_COLUMNS).findLastIndex(hasContent) + 1;
    return Math.max(count, last);
  }, 1);
}

/**
 * Builds one table cell from an authored cell, keeping its editor instrumentation.
 * @param {Element|undefined} source The authored cell (missing when the row is short)
 * @param {'td'|'th'} tag The cell element
 * @param {'col'|'row'} [scope] Header scope for th
 * @returns {HTMLTableCellElement}
 */
function buildCell(source, tag, scope) {
  const cell = document.createElement(tag);
  if (scope) cell.scope = scope;
  if (source) {
    moveInstrumentation(source, cell);
    cell.append(...source.childNodes);
  }
  return cell;
}

/**
 * Makes the scroll region focusable (and named) only while the table overflows it,
 * so keyboard users can scroll it without an extra tab stop on wide screens.
 * @param {HTMLElement} region The scroll container
 */
function watchOverflow(region) {
  const update = () => {
    if (region.scrollWidth > region.clientWidth + 1) region.tabIndex = 0;
    else region.removeAttribute('tabindex');
  };
  update();
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(region);
}

/**
 * Loads and decorates the block.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > .table-scroll')) return;

  const rows = [...block.children];
  // the Caption field is a row with one cell; Table Rows have one cell per column
  const captionRow = rows[0]?.children.length === 1 ? rows.shift() : null;
  const captionCell = captionRow?.firstElementChild;

  const table = document.createElement('table');
  if (captionCell && hasContent(captionCell)) {
    const caption = document.createElement('caption');
    moveInstrumentation(captionCell, caption);
    const [only] = captionCell.children;
    // a text field may arrive wrapped in a paragraph: keep its instrumentation, not the <p>
    if (captionCell.children.length === 1 && only.tagName === 'P') {
      moveInstrumentation(only, caption);
      caption.append(...only.childNodes);
    } else {
      caption.append(...captionCell.childNodes);
    }
    table.append(caption);
  }

  const cellRows = rows.map((row) => [...row.children]);
  const columns = columnCount(cellRows);
  const withHeader = !block.classList.contains('no-header') && rows.length > 1;
  const rowHeaders = block.classList.contains('row-headers');

  const thead = document.createElement('thead');
  const tbody = document.createElement('tbody');
  rows.forEach((row, r) => {
    const tr = document.createElement('tr');
    moveInstrumentation(row, tr);
    const isHeader = withHeader && r === 0;
    for (let c = 0; c < columns; c += 1) {
      const source = cellRows[r][c];
      if (isHeader) tr.append(buildCell(source, 'th', 'col'));
      else if (rowHeaders && c === 0) tr.append(buildCell(source, 'th', 'row'));
      else tr.append(buildCell(source, 'td'));
    }
    (isHeader ? thead : tbody).append(tr);
  });
  if (thead.rows.length) table.append(thead);
  table.append(tbody);

  const region = document.createElement('div');
  region.className = 'table-scroll';
  region.setAttribute('role', 'region');
  const captionText = table.caption?.textContent.trim();
  if (captionText) {
    tableCount += 1;
    table.caption.id = `table-caption-${tableCount}`;
    region.setAttribute('aria-labelledby', table.caption.id);
  } else {
    region.setAttribute('aria-label', FALLBACK_LABEL);
  }
  region.append(table);

  block.replaceChildren(region);
  watchOverflow(region);
}
