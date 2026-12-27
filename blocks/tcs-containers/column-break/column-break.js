/*
 * Column Break: an item of a Columns Container section
 * (blocks/tcs-containers/columns-container). It marks where a column starts and
 * holds its Column name; the components after it, up to the next Column Break,
 * are the column's content. It stays in its column as the column's label, shown
 * in Universal Editor edit mode only (to select it and edit its properties),
 * hidden on the page. It can only be inserted in a Columns Container.
 *
 * Content contract (key-value block): one row "title | <Column name>".
 */

/**
 * Reads the Column name (key-value row "title", else the last cell of the first
 * row). Kept on the element, so it can be read again after the rows are gone.
 * @param {Element} block The Column Break block
 * @returns {{ title: string }}
 */
export function readColumn(block) {
  if (!('columnTitle' in block.dataset)) {
    const rows = [...block.children].filter((row) => row.children.length === 2);
    const titleRow = rows.find((row) => row.firstElementChild.textContent.trim().toLowerCase() === 'title');
    const cell = titleRow ? titleRow.lastElementChild : block.firstElementChild?.lastElementChild;
    block.dataset.columnTitle = cell?.textContent.trim() || '';
  }
  return { title: block.dataset.columnTitle };
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const { title } = readColumn(block);
  const column = block.closest('.columns-container-column');
  const index = column ? [...column.parentElement.children].indexOf(column) + 1 : 1;
  const label = document.createElement('p');
  label.className = 'column-break-label';
  label.textContent = title || `Column ${index}`;
  block.replaceChildren(label);
}
