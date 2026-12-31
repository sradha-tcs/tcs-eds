/*
 * Image Composition (tcs-content/image-composition)
 * A full-width dark band: centred eyebrow, title, description and up to two calls to
 * action, with up to nine Collage Image Items placed around them.
 *
 * Authoring contract (_image-composition.json): a key-value block. Rows whose first
 * cell names a block property are settings; every other row is a Collage Image Item
 * (image, optional alt text, image treatment), in authoring order.
 *
 * Sections: 1 imports, 2 constants, 3 parsing, 4 validation and normalization (in
 * image-composition-config.js), 5 DOM helpers, 6 background, 7 content and CTAs,
 * 8 collage images, 9 treatments, 10-12 float, parallax and animation controls
 * (Phase 7), 13 decorate.
 */

/* ================================================================ 1. imports */

import { createOptimizedPicture } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  IMAGE_TREATMENTS,
  assignSlots,
  blockClassesOf,
  ctaClassesOf,
  effectiveTreatment,
  hasCta,
  isConfigKey,
  normalizeConfig,
  normalizeKey,
  pick,
} from './image-composition-config.js';

/* ============================================================== 2. constants */

const ITEM_MODEL = 'image-collage-item';

/** Keys whose value cell is kept as an element, not only read as text. */
const ELEMENT_KEYS = [
  'title', 'description', 'primarycta', 'secondarycta', 'backgroundimage', 'textureimage',
];

/** Picture sources: background and texture fill the block. */
const BACKDROP_BREAKPOINTS = [
  { media: '(min-width: 75rem)', width: '2000' },
  { media: '(min-width: 37.5rem)', width: '1200' },
  { width: '750' },
];

/** Picture sources: a collage photo is at most about a third of the frame. */
const PHOTO_BREAKPOINTS = [
  { media: '(min-width: 37.5rem)', width: '750' },
  { width: '480' },
];

/** Read after a CTA that opens a new tab (fixed English, as agreed for now). */
const NEW_WINDOW_NOTE = ' (opens in a new tab)';

/** Editor-only notes on items that cannot be shown (fixed English, as agreed). */
const NOTE_MISSING_IMAGE = 'Collage image: add an image. Not shown on the page.';
const NOTE_EXTRA_IMAGE = 'Collage image: only the first 9 images are shown. Not shown on the page.';

/* ================================================================ 3. parsing */

/**
 * The text of a cell, whitespace collapsed.
 * @param {Element} cell
 * @returns {string}
 */
function textOf(cell) {
  return (cell?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * True when a row is a Collage Image Item rather than a block setting.
 * @param {Element} row
 * @returns {boolean}
 */
function isItemRow(row) {
  if (row.dataset.aueModel === ITEM_MODEL) return true;
  const [keyCell, valueCell, ...rest] = row.children;
  if (!keyCell || !valueCell || rest.length) return true;
  return keyCell.querySelector('picture, img') !== null || !isConfigKey(textOf(keyCell));
}

/**
 * Reads the block rows.
 * @param {Element} block
 * @returns {{raw: Object<string, string>, cells: Object<string, Element>, items: Element[]}}
 *   raw: text values by normalized key (a CTA link gives its href, and its text under
 *   <key>linktext); cells: the value cells of ELEMENT_KEYS; items: item rows in order
 */
function readRows(block) {
  const raw = {};
  const cells = {};
  const items = [];
  [...block.children].forEach((row) => {
    if (isItemRow(row)) {
      items.push(row);
      return;
    }
    const [keyCell, valueCell] = row.children;
    const key = normalizeKey(textOf(keyCell));
    const link = valueCell.querySelector('a[href]');
    if (ELEMENT_KEYS.includes(key)) cells[key] = valueCell;
    if (link && key.endsWith('cta')) {
      raw[key] = link.getAttribute('href');
      raw[`${key}linktext`] = textOf(link);
    } else {
      raw[key] = textOf(valueCell);
    }
  });
  return { raw, cells, items };
}

/**
 * Reads a Collage Image Item row: its image, its alt text and its treatment.
 * Alt text usually arrives collapsed into the image; a separate text cell also counts.
 * @param {Element} row
 * @returns {{row: Element, img: Element|null, alt: string, treatment: string}}
 */
function readItem(row) {
  const img = row.querySelector('img[src]');
  const texts = [...row.children]
    .filter((cell) => !cell.querySelector('picture, img'))
    .map(textOf)
    .filter(Boolean);
  const treatment = texts.find((text) => IMAGE_TREATMENTS.includes(text.toLowerCase())) ?? '';
  const altText = texts.find((text) => text !== treatment) ?? '';
  return {
    row,
    img,
    alt: altText || (img?.getAttribute('alt') ?? '').trim(),
    treatment,
  };
}

/* ========================================================== 5. DOM helpers */

/**
 * Creates an element with classes and, optionally, text.
 * @param {string} tag
 * @param {string[]|string} [classes]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function element(tag, classes = [], text = '') {
  const node = document.createElement(tag);
  [classes].flat().filter(Boolean).forEach((name) => node.classList.add(name));
  if (text) node.textContent = text;
  return node;
}

/**
 * Moves the Universal Editor instrumentation of an authored cell to the element that
 * replaces it: from the cell itself, then from an instrumented element inside it
 * (wrapTextNodes moves a cell's attributes onto the paragraph it creates).
 * @param {Element} cell
 * @param {Element} target
 */
function adoptInstrumentation(cell, target) {
  if (!cell) return;
  moveInstrumentation(cell, target);
  if (target.hasAttribute('data-aue-prop')) return;
  const inner = cell.querySelector('[data-aue-prop]');
  if (inner && !target.contains(inner)) moveInstrumentation(inner, target);
}

/**
 * The image source of a cell: an image, or a link to an image.
 * @param {Element} cell
 * @returns {{src: string, img: Element|null}|null}
 */
function imageSourceOf(cell) {
  const img = cell?.querySelector('img[src]');
  if (img) return { src: img.getAttribute('src'), img };
  const link = cell?.querySelector('a[href]');
  return link ? { src: link.getAttribute('href'), img: null } : null;
}

/**
 * A picture of an authored image, keeping its instrumentation and intrinsic size.
 * Same-origin images get optimized sources; others are used as they are, because
 * createOptimizedPicture keeps only the path.
 * @param {{src: string, img: Element|null}} source
 * @param {string} alt Empty for a decorative image
 * @param {boolean} eager Loaded at once, with high fetch priority
 * @param {object[]} breakpoints
 * @returns {HTMLPictureElement}
 */
function optimizedPicture(source, alt, eager, breakpoints) {
  const sameOrigin = new URL(source.src, window.location.href).origin === window.location.origin;
  let picture;
  if (sameOrigin) {
    picture = createOptimizedPicture(source.src, alt, eager, breakpoints);
  } else {
    picture = element('picture');
    const plain = element('img');
    plain.src = source.src;
    plain.alt = alt;
    plain.loading = eager ? 'eager' : 'lazy';
    picture.append(plain);
  }
  const img = picture.querySelector('img');
  if (eager) img.setAttribute('fetchpriority', 'high');
  if (source.img) {
    ['width', 'height'].forEach((name) => {
      const value = source.img.getAttribute(name);
      if (value) img.setAttribute(name, value);
    });
    moveInstrumentation(source.img, img);
  }
  return picture;
}

/* ============================================================ 6. background */

/**
 * True when the block is the first block of the page, so its background image is
 * likely the largest paint and is loaded at once.
 * @param {Element} block
 * @returns {boolean}
 */
function isFirstBlock(block) {
  return document.querySelector('main .block') === block;
}

/**
 * The background layers: image (optional), overlay (only with an image) and texture
 * (optional, decorative). The colour itself is the block's own background.
 * @param {Element} block
 * @param {Object<string, Element>} cells
 * @param {object} config
 * @returns {{backdrop: HTMLElement, hasBackgroundImage: boolean}}
 */
function buildBackdrop(block, cells, config) {
  const backdrop = element('div', 'image-composition-backdrop');
  const background = imageSourceOf(cells.backgroundimage);
  const texture = imageSourceOf(cells.textureimage);

  if (background) {
    const alt = config.backgroundImageAlt || (background.img?.getAttribute('alt') ?? '').trim();
    const eager = isFirstBlock(block);
    const picture = optimizedPicture(background, alt, eager, BACKDROP_BREAKPOINTS);
    picture.classList.add('image-composition-background');
    if (!alt) picture.setAttribute('aria-hidden', 'true');
    const overlay = element('div', 'image-composition-overlay');
    overlay.setAttribute('aria-hidden', 'true');
    backdrop.append(picture, overlay);
  }
  if (texture) {
    const picture = optimizedPicture(texture, '', false, BACKDROP_BREAKPOINTS);
    picture.classList.add('image-composition-texture');
    picture.setAttribute('aria-hidden', 'true');
    backdrop.append(picture);
  }
  return { backdrop, hasBackgroundImage: Boolean(background) };
}

/* ================================================== 7. content and CTAs */

/**
 * The eyebrow line, or null when not authored.
 * @param {object} config
 * @returns {HTMLElement|null}
 */
function buildEyebrow(config) {
  return config.eyebrow ? element('p', 'image-composition-eyebrow', config.eyebrow) : null;
}

/**
 * The title heading, or null when not authored. A hidden title stays in the
 * accessibility tree (visually hidden); the editor shows it, marked.
 * @param {object} config
 * @param {Element} cell The authored title cell
 * @param {boolean} editor
 * @returns {HTMLElement|null}
 */
function buildTitle(config, cell, editor) {
  if (!config.title) return null;
  const classes = ['image-composition-title', config.titleWeight];
  const heading = element(config.titleType, classes, config.title);
  adoptInstrumentation(cell, heading);
  if (config.titleHidden) {
    heading.classList.add(editor ? 'is-hidden-in-page' : 'visually-hidden');
  }
  return heading;
}

/**
 * The description, built from the authored rich text nodes (nothing re-parsed as
 * HTML; images inside it stay there). Show description off removes it from the
 * page; the editor shows it, marked.
 * @param {object} config
 * @param {Element} cell The authored description cell
 * @param {boolean} editor
 * @returns {HTMLElement|null}
 */
function buildDescription(config, cell, editor) {
  if (!cell || !(textOf(cell) || cell.querySelector('picture, img'))) return null;
  if (!config.showDescription && !editor) return null;
  const description = element('div', ['image-composition-description', config.descriptionSize]);
  adoptInstrumentation(cell, description);
  description.append(...cell.childNodes);
  if (!config.showDescription) description.classList.add('is-hidden-in-page');
  return description;
}

/**
 * One CTA link in its button wrapper, or null when it has no safe link or no name.
 * @param {object} cta From normalizeCta
 * @param {Element} cell The authored link cell
 * @returns {HTMLElement|null}
 */
function buildCta(cta, cell) {
  if (!hasCta(cta)) return null;
  const link = element('a', ctaClassesOf(cta), cta.text);
  link.href = cta.href;
  if (cta.newWindow) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(element('span', 'visually-hidden', NEW_WINDOW_NOTE));
  }
  adoptInstrumentation(cell, link);
  const wrapper = element('p', 'button-wrapper');
  wrapper.append(link);
  return wrapper;
}

/**
 * The text column: eyebrow, title and description, then the CTA row.
 * @param {object} config
 * @param {Object<string, Element>} cells
 * @param {boolean} editor
 * @returns {HTMLElement}
 */
function buildContent(config, cells, editor) {
  const content = element('div', 'image-composition-content');
  const text = element('div', 'image-composition-text');
  text.append(...[
    buildEyebrow(config),
    buildTitle(config, cells.title, editor),
    buildDescription(config, cells.description, editor),
  ].filter(Boolean));
  if (text.childElementCount) content.append(text);

  const ctas = [
    buildCta(config.primaryCta, cells.primarycta),
    buildCta(config.secondaryCta, cells.secondarycta),
  ].filter(Boolean);
  if (ctas.length) {
    const row = element('div', 'image-composition-ctas');
    row.append(...ctas);
    content.append(row);
  }
  return content;
}

/* ===================================================== 8. collage images */

/**
 * True when an item has an image to show.
 * @param {{img: Element|null}} item
 * @returns {boolean}
 */
function hasImage(item) {
  return Boolean(item.img);
}

/**
 * Turns an item row into a placed photo: item > parallax layer > float layer > picture.
 * The row element itself is kept, so its editor instrumentation stays.
 * @param {{row: Element, img: Element, alt: string, treatment: string}} item
 * @param {number} slot 1 to 9
 */
function decoratePhoto(item, slot) {
  const { row, img, alt } = item;
  const source = { src: img.getAttribute('src'), img };
  const picture = optimizedPicture(source, alt, false, PHOTO_BREAKPOINTS);
  const parallax = element('div', 'image-composition-parallax');
  const float = element('div', 'image-composition-float');
  float.append(picture);
  parallax.append(float);
  row.replaceChildren(parallax);
  row.className = 'image-composition-item';
  row.dataset.slot = String(slot);
  row.dataset.treatment = pick(item.treatment, IMAGE_TREATMENTS, '');
}

/**
 * Turns an item that cannot be shown into an editor placeholder.
 * @param {Element} row
 * @param {string} note
 */
function markUnplaced(row, note) {
  row.className = 'image-composition-item is-unplaced';
  row.replaceChildren(element('p', 'image-composition-note', note));
}

/**
 * The photo layer. On the page, items without an image or beyond nine are left out
 * (with a console warning); in the editor they stay as marked placeholders.
 * @param {Element[]} rows Item rows in authoring order
 * @param {boolean} editor
 * @returns {HTMLElement}
 */
function buildCollage(rows, editor) {
  const collage = element('div', 'image-composition-collage');
  const { placed, missing, extra } = assignSlots(rows.map(readItem), hasImage);

  placed.forEach((item, index) => decoratePhoto(item, index + 1));
  if (editor) {
    missing.forEach((item) => markUnplaced(item.row, NOTE_MISSING_IMAGE));
    extra.forEach((item) => markUnplaced(item.row, NOTE_EXTRA_IMAGE));
    collage.append(...rows);
  } else {
    if (missing.length || extra.length) {
      // eslint-disable-next-line no-console
      console.warn(`image-composition: ${missing.length} item(s) without an image and ${extra.length} beyond nine are not shown.`);
    }
    collage.append(...placed.map((item) => item.row));
  }
  return collage;
}

/* ========================================================== 9. treatments */

/**
 * Applies the colour treatment of every placed photo: the block's Image color wins
 * over each item's Image treatment.
 * @param {Element} collage
 * @param {object} config
 */
function applyTreatments(collage, config) {
  collage.querySelectorAll('.image-composition-item[data-slot]').forEach((item) => {
    const treatment = effectiveTreatment(item.dataset.treatment, config.imageColour);
    item.classList.toggle('is-black-white', treatment === 'black-white');
  });
}

/* ============================================================ 13. decorate */

/**
 * Loads and decorates the Image Composition block.
 * DOM order is backdrop, content, collage, so the heading is read before the photos;
 * CSS puts the photos visually behind the content.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const editor = isEditor();
  const { raw, cells, items } = readRows(block);
  const cellHeading = cells.title?.querySelector('h1, h2, h3, h4, h5, h6')?.tagName ?? '';
  const config = normalizeConfig(raw, { cellHeading });

  const { backdrop, hasBackgroundImage } = buildBackdrop(block, cells, config);
  const content = buildContent(config, cells, editor);
  const collage = buildCollage(items, editor);
  applyTreatments(collage, config);

  block.classList.add(...blockClassesOf(config, { hasBackgroundImage }));
  block.replaceChildren(backdrop, content, collage);
}
