/*
 * Table: turns the authored rows into a native <table> (_table.json, block description
 * sheet S.No. 18).
 *
 * Authored structure: one div row per Table Row item, one cell per column. The Columns
 * setting (the block's filter) picks the row type authors add: Table Row (1 column) or
 * Table Row (2-9 columns), fields column1text ... column9text. The table is as wide as
 * its widest row; shorter rows are padded with empty cells.
 *
 * Options (block classes):
 *   striped, bordered       every second body row tinted / a border on every cell
 *   no-header               the first row is data (default: th scope="col" header row)
 *   row-header              the first cell of each body row is a th scope="row"
 *   financial               dotted row lines, figures right-aligned; a body row with
 *                           only Column 1 filled is a section row: a centred
 *                           th scope="rowgroup" across the table that starts its own
 *                           tbody. A table that opens with a section row has no header
 *                           row (design: Table-2, Assets / Liabilities)
 * Narrow screens scroll the table sideways inside a labelled region that becomes
 * keyboard-focusable only while it scrolls (WCAG 1.4.10, 2.1.1).
 */
import { moveInstrumentation } from '../../../scripts/scripts.js';

const LABEL = 'Table';

/**
 * Whether a cell has anything to show.
 * @param {Element|undefined} cell An authored cell
 * @returns {boolean}
 */
function hasContent(cell) {
  return !!(cell && (cell.textContent.trim() || cell.querySelector('img, picture, svg, a, iframe')));
}

/**
 * Whether a Financial body row is a section row: Column 1 filled, every other cell empty.
 * @param {Element[]} cells The row's authored cells
 * @param {number} columns The table's column count
 * @returns {boolean}
 */
function isSectionRow(cells, columns) {
  return columns > 1 && hasContent(cells[0]) && !cells.slice(1).some(hasContent);
}

/**
 * Builds one table cell from an authored cell, keeping its editor instrumentation.
 * @param {Element|undefined} source The authored cell (missing when the row is short)
 * @param {'td'|'th'} tag The cell element
 * @param {'col'|'row'|'rowgroup'} [scope] Header scope for th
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
 * Makes the scroll region focusable only while the table overflows it, so keyboard
 * users can scroll it without an extra tab stop on wide screens.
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

  const { classList } = block;
  const rows = [...block.children];
  const cellRows = rows.map((row) => [...row.children]);
  const columns = Math.max(1, ...cellRows.map((cells) => cells.length));
  // row-headers: the option value of the first version of this block
  const rowHeaders = classList.contains('row-header') || classList.contains('row-headers');
  const financial = classList.contains('financial');
  // a Financial table that opens with a section row ("Assets") has no header row
  const opensWithSection = financial && rows.length > 0 && isSectionRow(cellRows[0], columns);
  const withHeader = !classList.contains('no-header') && rows.length > 1 && !opensWithSection;

  const table = document.createElement('table');
  const thead = document.createElement('thead');
  let tbody = document.createElement('tbody');
  const bodies = [tbody];

  rows.forEach((row, r) => {
    const cells = cellRows[r];
    const tr = document.createElement('tr');
    moveInstrumentation(row, tr);

    if (withHeader && r === 0) {
      for (let c = 0; c < columns; c += 1) tr.append(buildCell(cells[c], 'th', 'col'));
      thead.append(tr);
      return;
    }

    if (financial && isSectionRow(cells, columns)) {
      const heading = buildCell(cells[0], 'th', 'rowgroup');
      heading.colSpan = columns;
      tr.classList.add('table-section-row');
      tr.append(heading);
      if (tbody.rows.length) {
        tbody = document.createElement('tbody');
        bodies.push(tbody);
      }
      tbody.append(tr);
      return;
    }

    for (let c = 0; c < columns; c += 1) {
      const header = rowHeaders && c === 0;
      tr.append(buildCell(cells[c], header ? 'th' : 'td', header ? 'row' : undefined));
    }
    tbody.append(tr);
  });

  if (thead.rows.length) table.append(thead);
  table.append(...bodies.filter((body) => body.rows.length || bodies.length === 1));

  const region = document.createElement('div');
  region.className = 'table-scroll';
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', LABEL);
  region.append(table);

  block.replaceChildren(region);
  watchOverflow(region);
}
