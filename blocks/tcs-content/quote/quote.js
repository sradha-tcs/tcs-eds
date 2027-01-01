import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  cardClassesOf, classesOf, isFileNameAlt, normalizeConfig, normalizeKey, settingOf,
  trimLeadingQuoteMarks, trimTrailingQuoteMarks,
} from './quote-config.js';

/*
 * Quote: a rich-text quote with its attribution (author name, designation) and
 * an optional image (Figma "Text & Image Overlap"). Rendered as
 *   [div.quote-media > picture]
 *   + div.quote-card > figure.quote-content > blockquote + figcaption
 * in the reading order of the mobile layout (Image Position (Mobile)); CSS
 * overlaps the card on the image at every breakpoint. The card shows the
 * quotation marks (SVG icons drawn by CSS, only when the quote has text and
 * Display Quotes is on; off, the card reserves no space for them). Block
 * classes (quote-config.js): image positions, BG Color with the matching
 * global theme (theme-light / theme-dark) for the whole block (the card takes
 * the same colour), and the Quote-only animation options Motion Speed and
 * Animation Trigger, which tune
 * the shared Animation type of the Additional properties tab
 * (scripts.js setupBlockAnimation).
 *
 * Content contract: a key-value block (one row per property: name | value).
 * Rows: quote (rich text), displayQuotes (true / false; missing = true),
 * authorName, authorDesignation, image (picture; its alt is imageAlt),
 * imagePosition, imagePositionMobile, bgColor, motionSpeed, animationTrigger.
 * Every row is optional. Authored nodes are moved, never
 * re-parsed as HTML. Runs once per element (a second call leaves it unchanged).
 */

const TEXT_ROWS = ['authorname', 'authordesignation', 'imagealt'];

/**
 * Reads the key-value rows: option values as text, content cells as nodes.
 * @param {Element} block
 * @returns {{ raw: Object<string, string>, cells: Object<string, Element> }}
 */
function readRows(block) {
  const raw = {};
  const cells = {};
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!keyCell || !valueCell) return;
    const name = keyCell.textContent.trim();
    const key = normalizeKey(name);
    if (settingOf(name)) raw[name] = valueCell.textContent.trim();
    else if (key === 'quote' || key === 'image' || TEXT_ROWS.includes(key)) cells[key] = valueCell;
  });
  return { raw, cells };
}

/** the text of a plain-text row, or '' */
const textOf = (cell) => cell?.textContent.trim() || '';

/**
 * The image, with an authored alt text or an empty one (decorative), never the file name.
 * @param {Element|undefined} cell the image row's value cell
 * @param {Element|undefined} altCell an imageAlt row, if it wasn't collapsed into the img
 * @returns {HTMLDivElement|null}
 */
function buildMedia(cell, altCell) {
  const picture = cell?.querySelector('picture');
  const img = picture?.querySelector('img') || cell?.querySelector('img');
  if (!img) return null;
  const media = document.createElement('div');
  media.className = 'quote-media';
  moveInstrumentation(cell, media);
  const alt = altCell ? textOf(altCell) : (img.getAttribute('alt') || '').trim();
  img.alt = isFileNameAlt(alt, img.getAttribute('src')) ? '' : alt;
  media.append(picture || img);
  return media;
}

/**
 * Removes the double quotation marks an author typed around the quote, so they
 * don't repeat the card's own marks. Only the displayed text changes, and not in
 * the editor (the authored content is saved as typed).
 * @param {Element} blockquote
 */
function trimTypedQuoteMarks(blockquote) {
  const walker = document.createTreeWalker(blockquote, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.trim()) texts.push(walker.currentNode);
  }
  if (!texts.length) return;
  const first = texts[0];
  first.textContent = trimLeadingQuoteMarks(first.textContent);
  const last = texts[texts.length - 1];
  last.textContent = trimTrailingQuoteMarks(last.textContent);
}

/**
 * The quote and its attribution.
 * @param {Object<string, Element>} cells
 * @param {{ displayQuotes: boolean }} config from normalizeConfig()
 * @returns {{ figure: HTMLElement, hasText: boolean }|null} null when there is nothing to show
 */
function buildQuote(cells, config) {
  const figure = document.createElement('figure');
  figure.className = 'quote-content';

  const quoteCell = cells.quote;
  const hasQuote = !!quoteCell && (quoteCell.textContent.trim() !== '' || !!quoteCell.querySelector('img'));
  if (hasQuote || (quoteCell && isEditor())) {
    const blockquote = document.createElement('blockquote');
    blockquote.className = 'quote-text';
    moveInstrumentation(quoteCell, blockquote);
    // rich text keeps its paragraphs; plain text gets one
    if (quoteCell.querySelector(':scope > :is(p, ul, ol, h1, h2, h3, h4, h5, h6)')) {
      blockquote.append(...quoteCell.childNodes);
    } else if (hasQuote) {
      const p = document.createElement('p');
      p.append(...quoteCell.childNodes);
      blockquote.append(p);
    }
    // typed marks give way to the card's own; with Display Quotes off the text stays as authored
    if (hasQuote && config.displayQuotes && !isEditor()) trimTypedQuoteMarks(blockquote);
    figure.append(blockquote);
  }

  const name = textOf(cells.authorname);
  const designation = textOf(cells.authordesignation);
  if (name || designation) {
    const caption = document.createElement('figcaption');
    caption.className = 'quote-attribution';
    [['quote-author-name', name, cells.authorname],
      ['quote-author-designation', designation, cells.authordesignation]]
      .forEach(([className, text, cell]) => {
        if (!text) return;
        const span = document.createElement('span');
        span.className = className;
        moveInstrumentation(cell, span);
        span.textContent = text;
        caption.append(span);
      });
    figure.append(caption);
  }

  return figure.children.length ? { figure, hasText: hasQuote } : null;
}

/**
 * Animation Trigger "On Page Load": plays the shared animation as soon as the
 * block is shown instead of when it scrolls into view. setupBlockAnimation()
 * prepares the block (animate-ready) right after decorate() and only when the
 * animation may play (not in the editor, not with reduced motion), so this
 * only adds the global animate-in class once the section is visible.
 * @param {Element} block
 */
function playOnLoad(block) {
  const play = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (block.classList.contains('animate-ready')) block.classList.add('animate-in');
  }));
  const section = block.closest('.section');
  if (!section || section.dataset.sectionStatus === 'loaded') {
    play();
    return;
  }
  const observer = new MutationObserver(() => {
    if (section.dataset.sectionStatus !== 'loaded') return;
    observer.disconnect();
    play();
  });
  observer.observe(section, { attributes: true, attributeFilter: ['data-section-status'] });
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > :is(.quote-card, .quote-media)')) return;
  const { raw, cells } = readRows(block);
  const { config, warnings } = normalizeConfig(raw);
  // eslint-disable-next-line no-console
  warnings.forEach((warning) => console.warn(warning));

  const media = buildMedia(cells.image, cells.imagealt);
  const content = buildQuote(cells, config);
  let card = null;
  if (content) {
    card = document.createElement('div');
    card.className = 'quote-card';
    card.classList.add(...cardClassesOf(config, { hasText: content.hasText }));
    card.append(content.figure);
  }
  const parts = config.imagePositionMobile === 'bottom' ? [card, media] : [media, card];
  block.replaceChildren(...parts.filter(Boolean));
  block.classList.add(...classesOf(config, { hasImage: !!media }));

  if (config.animationTrigger === 'motion-on-load') playOnLoad(block);
}
