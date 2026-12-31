import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  TEXT_ALIGNMENTS, TEXT_COLORS, TEXT_STYLES, colorOfLink, isSpace, normalizeConfig, settingOfValue,
  splitWords, wordDelay,
} from './proxy-text-config.js';

/*
 * Proxy Text: authored rich text in a block, so its Style options (block
 * classes) reach the page. Content contract: one row, one cell holding the
 * rich text (field "text"). The authored rich-text cell is kept in place, so
 * Universal Editor can edit it. This script reads key-value options, turns
 * colour links (#black, #grey-600, #white, #grey-200) into coloured words and
 * wraps words only for Enable Text Animation. In the editor it adds the colour
 * palette for selected words (proxy-text-editor.js).
 * Runs once per element (data-proxy-text-ready).
 */

const FILTER = 'proxy-text';

const normalizeKey = (key) => String(key || '').toLowerCase()
  .replace(/[^a-z0-9]/g, '');

/**
 * Reads Proxy Text key-value rows and finds the rich-text content cell. Rows
 * with a single cell (a block rendered without key-value: the rich text
 * first, then one value per row) are read by their values.
 * @param {Element} block the Proxy Text block
 * @returns {{ values: Object, content: Element|null, textRow: Element|null }}
 */
function readBlock(block) {
  const values = {};
  let content = null;
  let textRow = null;
  const single = [];
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (keyCell && !valueCell) single.push(row);
    if (!keyCell || !valueCell) return;
    const key = normalizeKey(keyCell.textContent);
    if (key === 'text') {
      content = valueCell;
      textRow = row;
    } else if (key === 'textanimation') {
      values.textAnimation = valueCell.textContent.trim();
    } else if (key === 'maxtextcontentwidth') {
      values.maxTextContentWidth = valueCell.textContent.trim();
    } else if (key === 'textcolor') {
      values.textColor = valueCell.textContent.trim();
    } else if (key === 'textstyle') {
      values.textStyle = valueCell.textContent.trim();
    } else if (key === 'textalignment') {
      values.textAlignment = valueCell.textContent.trim();
    }
  });
  if (!content && single.length) {
    textRow = single.shift();
    content = textRow.firstElementChild;
  }
  single.forEach((row) => {
    const value = row.textContent.trim();
    const name = settingOfValue(value);
    if (name && values[name] === undefined) values[name] = value;
  });
  if (!content) content = block.querySelector(':scope > div > div');
  return { values, content, textRow };
}

/**
 * A new element of the given tag holding the node.
 * @param {string} tag the tag name
 * @param {Node} node the node to wrap
 * @returns {Element}
 */
function wrapIn(tag, node) {
  const element = document.createElement(tag);
  element.append(node);
  return element;
}

/**
 * Colour links: words linked to #black, #grey-600, #white or #grey-200 show in
 * that colour. On the page the link becomes a plain span (not a link for
 * keyboard or screen-reader users). In the editor it stays a link, coloured by
 * its href in proxy-text.css (no class is added, so none is saved with the
 * text), so authors can still edit it or change it with the colour palette.
 * @param {Element} content the rich-text cell
 */
function colorLinks(content) {
  if (isEditor()) return;
  content.querySelectorAll('a[href]').forEach((link) => {
    const color = colorOfLink(link.getAttribute('href'), window.location.href);
    if (!color) return;
    const classes = ['proxy-text-color', `proxy-text-color-${color}`];
    const words = document.createElement('span');
    words.classList.add(...classes);
    words.append(...link.childNodes);
    // decorateButtons() turned a lone bold / italic link into a button and
    // dropped its <strong> / <em>: undo that, keeping the formatting
    let replacement = words;
    if (link.classList.contains('button')) {
      const wrapper = link.closest('p.button-wrapper');
      wrapper?.classList.remove('button-wrapper');
      if (wrapper && !wrapper.classList.length) wrapper.removeAttribute('class');
      const bold = link.classList.contains('primary') || link.classList.contains('accent');
      const italic = link.classList.contains('secondary') || link.classList.contains('accent');
      if (italic) replacement = wrapIn('em', replacement);
      if (bold) replacement = wrapIn('strong', replacement);
    }
    link.replaceWith(replacement);
  });
}

/**
 * Wraps every word of the text in a span with its animation delay. Text nodes
 * are replaced in place, so links, lists and formatting stay as authored.
 * @param {Element} root the rich-text cell
 * @returns {number} the number of words wrapped
 */
function wrapWords(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.textContent.trim()
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let index = 0;
  nodes.forEach((node) => {
    const fragment = document.createDocumentFragment();
    splitWords(node.textContent).forEach((token) => {
      if (isSpace(token)) {
        fragment.append(token);
        return;
      }
      const word = document.createElement('span');
      word.className = 'proxy-text-word';
      word.style.setProperty('--proxy-text-word-delay', `${wordDelay(index)}ms`);
      word.textContent = token;
      fragment.append(word);
      index += 1;
    });
    node.replaceWith(fragment);
  });
  return index;
}

/**
 * Enable Text Animation: the words appear one after another once the block is
 * in view. Not in the editor (the text stays editable) or for reduced motion.
 * @param {Element} block the Proxy Text block
 * @param {Element} content the rich-text cell
 */
function animateWords(block, content) {
  if (isEditor() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!wrapWords(content)) return;
  block.classList.add('proxy-text-animated');
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    block.classList.add('proxy-text-revealed');
  }, { rootMargin: '0px 0px -10% 0px' });
  observer.observe(block);
}

/**
 * Decorates a Proxy Text block.
 * @param {Element} block The Proxy Text block
 */
export default function decorate(block) {
  if (block.dataset.proxyTextReady === 'true') return;
  block.dataset.proxyTextReady = 'true';

  const { values, content, textRow } = readBlock(block);
  if (!content) return;
  content.classList.add('proxy-text-content');

  const { config, warnings } = normalizeConfig(values);
  // eslint-disable-next-line no-console
  warnings.forEach((warning) => console.warn(`Proxy Text: ${warning}`));

  if (textRow) moveInstrumentation(textRow, content);
  block.replaceChildren(content);

  const legacyAnimation = block.classList.contains('text-animation');
  block.classList.remove('text-animation', 'text-width-full', 'space-right-block-25');
  if (config.maxTextContentWidth) block.classList.add(config.maxTextContentWidth);
  block.classList.remove(...TEXT_COLORS.map((color) => `text-color-${color}`));
  if (config.textColor) block.classList.add(`text-color-${config.textColor}`);
  block.classList.remove(...TEXT_STYLES.map((style) => `text-${style}`));
  if (config.textStyle) block.classList.add(`text-${config.textStyle}`);
  block.classList.remove(...TEXT_ALIGNMENTS.map((alignment) => `text-align-${alignment}`));
  if (config.textAlignment) block.classList.add(`text-align-${config.textAlignment}`);

  colorLinks(content);

  // the rich-text toolbar comes from the proxy-text filter; AEM sets it on the
  // block, so the editable cell gets it too if it has none
  if (isEditor() && content.dataset.aueType === 'richtext' && !content.dataset.aueFilter) {
    content.dataset.aueFilter = FILTER;
  }

  // the colour palette for selected words: editor only, so the page never loads it
  if (isEditor()) {
    import('./proxy-text-editor.js').then(({ default: installPalette }) => installPalette());
  }

  if (config.textAnimation || legacyAnimation) animateWords(block, content);
}
