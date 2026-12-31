import { isEditor } from '../../../scripts/scripts.js';
import { isSpace, splitWords, wordDelay } from './proxy-text-config.js';

/*
 * Proxy Text: authored rich text in a block, so its Style options (block
 * classes) reach the page. Content contract: one row, one cell holding the
 * rich text (field "text"). The cell is kept as it is, so Universal Editor
 * can still edit the text in place; this script only adds classes and, for
 * Enable Text Animation, wraps the words in spans. Options are block classes
 * styled in proxy-text.css: space-right-block-25, text-display-1 to
 * text-label-1, text-color-*, text-align-*, text-animation.
 * Runs once per element (data-proxy-text-ready).
 */

const FILTER = 'proxy-text';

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

  const content = block.querySelector(':scope > div > div');
  if (!content) return;
  content.classList.add('proxy-text-content');

  // the rich-text toolbar comes from the proxy-text filter; AEM sets it on the
  // block, so the editable cell gets it too if it has none
  if (isEditor() && content.dataset.aueType === 'richtext' && !content.dataset.aueFilter) {
    content.dataset.aueFilter = FILTER;
  }

  if (block.classList.contains('text-animation')) animateWords(block, content);
}
