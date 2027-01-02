import { moveInstrumentation } from '../../../scripts/scripts.js';

/*
 * Stats: an optional heading over a grid of statistics (Figma "Stats Card" 7813:16798),
 * each a figure with what it measures above it. No counters and no units are added: the
 * figure is shown exactly as authored.
 *
 * Content contract (key-value block, _stats.json): one row per property, key | value.
 *   statHeading    optional Heading (rich text); its paragraphs become lines of one <h2>
 *   statInfoList   the Stat Info List multifield. Each item is its Stat Title (statValue,
 *                  text, one paragraph; not "statTitle": xwalk lint reserves the …Title
 *                  suffix for links) then its Stat Info (statInfo, rich text). AEM
 *                  renders the items separated by <hr>, or as <ul><li> items; both
 *                  are read.
 *   statStyle      2-column | 3-column | 4-column (desktop columns; default 3-column)
 * Additional properties (anchor, hide, animation, motion, spacing) arrive as block
 * classes and are handled by scripts.js and styles/block-options.css.
 *
 * Decorated markup
 *   [h2.stats-heading] + ul.stats-list > li.stats-item > div.stats-info (rich text)
 *   + p.stats-title
 * The info comes first, as in Figma, so the reading order matches what is seen.
 * Block class: stats-2-column | stats-3-column | stats-4-column.
 *
 * An item whose Stat Title is empty can't be told apart from one whose Stat Info starts
 * with a plain paragraph: its first paragraph is shown as the figure.
 * Runs once per element (loadBlock status guard and the heading / list check below).
 */

const STYLES = ['2-column', '3-column', '4-column'];
const DEFAULT_STYLE = '3-column';
const STYLE_CLASSES = STYLES.map((style) => `stats-${style}`);

/** "statInfoList", "Stat Info List" → "statinfolist" */
const normalizeKey = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The authored Style, or 3-column when it is empty or unknown.
 * @param {string} value e.g. "4-column"
 * @returns {string}
 */
const styleOf = (value) => {
  const style = String(value ?? '').trim().toLowerCase();
  return STYLES.includes(style) ? style : DEFAULT_STYLE;
};

/** True when the node holds visible content (text or media). */
const hasContent = (node) => node.textContent.trim() !== ''
  || (node.nodeType === Node.ELEMENT_NODE && !!node.querySelector('img, picture, svg'));

/**
 * The block's authored cells: the Heading and Stat Info List cells and the Style text.
 * @param {Element} block The block element
 * @returns {{ heading: Element|undefined, list: Element|undefined, style: string }}
 */
function readRows(block) {
  let heading;
  let list;
  let style = '';
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!keyCell || !valueCell) return;
    const key = normalizeKey(keyCell.textContent);
    if (key === 'statheading') heading = valueCell;
    else if (key === 'statinfolist') list = valueCell;
    else if (key === 'statstyle') style = valueCell.textContent;
  });
  return { heading, list, style };
}

/**
 * The Heading as one <h2>, keeping its inline formatting and line breaks. Each
 * authored paragraph (or heading) becomes a line of it.
 * @param {Element|undefined} cell The Heading value cell
 * @returns {HTMLHeadingElement|null} null when the Heading is empty
 */
function buildHeading(cell) {
  if (!cell || !hasContent(cell)) return null;
  const h2 = document.createElement('h2');
  h2.className = 'stats-heading';
  const lines = [...cell.children].filter(hasContent);
  if (!lines.length) {
    h2.append(...cell.childNodes);
  } else {
    lines.forEach((line, i) => {
      if (i) h2.append(document.createElement('br'));
      h2.append(...line.childNodes);
    });
  }
  moveInstrumentation(cell, h2);
  return h2;
}

/**
 * Splits a cell's child nodes into items at each <hr>. Loose text becomes a paragraph;
 * whitespace and empty items are dropped.
 * @param {Node} parent The cell (or list item) whose children are read
 * @returns {Element[][]}
 */
function groupByRule(parent) {
  const items = [[]];
  [...parent.childNodes].forEach((node) => {
    if (node.nodeName === 'HR') {
      items.push([]);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      items[items.length - 1].push(node);
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      const p = document.createElement('p');
      p.append(node);
      items[items.length - 1].push(p);
    }
  });
  return items.filter((nodes) => nodes.some(hasContent));
}

/**
 * The items of the Stat Info List cell, each as its elements in authored order.
 * @param {Element|undefined} cell The Stat Info List value cell
 * @returns {Element[][]}
 */
function splitItems(cell) {
  if (!cell) return [];
  const [only, ...others] = cell.children;
  if (only?.matches('ul, ol') && !others.length && !cell.querySelector(':scope > hr')) {
    return [...only.children].flatMap((li) => groupByRule(li));
  }
  return groupByRule(cell);
}

/**
 * One statistic: its info (rich text, kept as authored) above its figure.
 * @param {Element[]} nodes The item's elements: Stat Title, then Stat Info
 * @returns {HTMLLIElement}
 */
function buildItem(nodes) {
  const [first, ...rest] = nodes.filter(hasContent);
  const li = document.createElement('li');
  li.className = 'stats-item';

  if (rest.length) {
    const info = document.createElement('div');
    info.className = 'stats-info';
    info.append(...rest);
    li.append(info);
  }

  const title = document.createElement('p');
  title.className = 'stats-title';
  title.textContent = first.textContent.trim();
  moveInstrumentation(first, title);
  li.append(title);
  return li;
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > :is(.stats-heading, .stats-list)')) return;

  const { heading, list, style } = readRows(block);
  block.classList.remove(...STYLE_CLASSES);
  block.classList.add(`stats-${styleOf(style)}`);

  const parts = [];
  const h2 = buildHeading(heading);
  if (h2) parts.push(h2);

  const items = splitItems(list).map(buildItem);
  if (items.length) {
    const ul = document.createElement('ul');
    ul.className = 'stats-list';
    if (list) moveInstrumentation(list, ul);
    ul.append(...items);
    parts.push(ul);
  }
  block.replaceChildren(...parts);
}
