/*
 * Image Composition (tcs-content/image-composition)
 * A full-width band (Dark mode: Dark, Dark Blue, Dark Green or Navy background; Light
 * mode: light grey): centred title, description and up to two calls to action, with
 * nine Collage Image Items placed around them.
 *
 * Authoring contract (_image-composition.json): a key-value block. Rows whose first
 * cell names a block property are settings; every other row is a Collage Image Item
 * (image, optional alt text, image treatment), in authoring order.
 *
 * Sections: 1 imports, 2 constants, 3 parsing, 4 validation and normalization (in
 * image-composition-config.js), 5 DOM helpers, 6 background, 7 content and CTAs,
 * 8 collage images, 9 treatments, 10 zig-zag (CSS only), 11 parallax, 12 pause / play
 * button, 13 animation trigger, 14 decorate.
 */

/* ================================================================ 1. imports */

import { createOptimizedPicture } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  IMAGE_TREATMENTS,
  MAX_IMAGES,
  assignSlots,
  blockClassesOf,
  ctaClassesOf,
  effectiveTreatment,
  hasCta,
  hasParallax,
  hasZigzag,
  isConfigKey,
  isImageHref,
  isUsableImageSrc,
  normalizeConfig,
  normalizeKey,
  pick,
  scrollProgress,
} from './image-composition-config.js';

/* ============================================================== 2. constants */

const ITEM_MODEL = 'image-collage-item';

/**
 * Keys whose value cell is kept as an element, not only read as text: its content is
 * reused, or its Universal Editor instrumentation moves to the element that shows it.
 */
const ELEMENT_KEYS = [
  'title', 'description',
  'primaryctatext', 'primarycta', 'secondaryctatext', 'secondarycta',
  'backgroundimage', 'textureimage',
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

/**
 * Editor-only note when the collage has fewer than nine images (fixed English, as agreed).
 * @param {number} count Images placed
 * @returns {string}
 */
function noteFewImages(count) {
  const missing = MAX_IMAGES - count;
  return `Collage images: ${count} of ${MAX_IMAGES} added. Add ${missing} more; the design has ${MAX_IMAGES}.`;
}

/** The pause / play button's name in each state. */
const LABEL_PAUSE = 'Pause animation';
const LABEL_PLAY = 'Play animation';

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
 * The image source of a cell or row: an image, or a link to an image (an image file
 * or an AEM Assets / Dynamic Media asset). Addresses the browser can't read, and
 * links to anything else (e.g. a page), give no source, so they never reach
 * optimizedPicture.
 * @param {Element} container A cell or an item row
 * @returns {{src: string, img: Element|null, link: Element|null}|null}
 */
function imageSourceOf(container) {
  const img = container?.querySelector('img[src]');
  if (img) {
    const src = img.getAttribute('src');
    return isUsableImageSrc(src) ? { src, img, link: null } : null;
  }
  const link = [...(container?.querySelectorAll('a[href]') ?? [])]
    .find((candidate) => isImageHref(candidate.getAttribute('href')));
  return link ? { src: link.getAttribute('href'), img: null, link } : null;
}

/**
 * Reads a Collage Image Item row: its image, its alt text and its treatment.
 * The image is an <img>, or a link to an image (e.g. a remote or Dynamic Media asset),
 * as for the background and texture (imageSourceOf). Alt text usually arrives
 * collapsed into the image; a separate text cell also counts, never the image cell.
 * @param {Element} row
 * @returns {{row: Element, source: {src: string, img: Element|null, link: Element|null}|null,
 *   alt: string, treatment: string}}
 */
function readItem(row) {
  const source = imageSourceOf(row);
  const texts = [...row.children]
    .filter((cell) => !cell.querySelector('picture, img, a[href]'))
    .map(textOf)
    .filter(Boolean);
  const treatment = texts.find((text) => IMAGE_TREATMENTS.includes(text.toLowerCase())) ?? '';
  const altText = texts.find((text) => text !== treatment) ?? '';
  return {
    row,
    source,
    alt: altText || (source?.img?.getAttribute('alt') ?? '').trim(),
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
 * A picture of an authored image, keeping its instrumentation and intrinsic size.
 * Same-origin images get optimized sources; others are used as they are, because
 * createOptimizedPicture keeps only the path.
 * Always lazy (PERF-02): the block is never the first block on a page, so none of its
 * images is the page's LCP image.
 * @param {{src: string, img: Element|null, link: Element|null}} source From imageSourceOf
 * @param {string} alt Empty for a decorative image
 * @param {object[]} breakpoints
 * @returns {HTMLPictureElement}
 */
function optimizedPicture(source, alt, breakpoints) {
  const sameOrigin = new URL(source.src, window.location.href).origin === window.location.origin;
  let picture;
  if (sameOrigin) {
    picture = createOptimizedPicture(source.src, alt, false, breakpoints);
  } else {
    picture = element('picture');
    const plain = element('img');
    plain.src = source.src;
    plain.alt = alt;
    plain.loading = 'lazy';
    picture.append(plain);
  }
  const img = picture.querySelector('img');
  if (source.img) {
    ['width', 'height'].forEach((name) => {
      const value = source.img.getAttribute(name);
      if (value) img.setAttribute(name, value);
    });
    moveInstrumentation(source.img, img);
  } else if (source.link) {
    // a linked image: the field's instrumentation is on the link or on its paragraph
    moveInstrumentation(source.link, img);
    const holder = source.link.parentElement?.closest('[data-aue-prop]');
    if (!img.hasAttribute('data-aue-prop') && holder) moveInstrumentation(holder, img);
  }
  return picture;
}

/* ============================================================ 6. background */

/**
 * The background layers: image (optional), overlay (only with an image) and texture
 * (optional, decorative). The colour itself is the block's own background.
 * @param {Object<string, Element>} cells
 * @param {object} config
 * @returns {{backdrop: HTMLElement, hasBackgroundImage: boolean}}
 */
function buildBackdrop(cells, config) {
  const backdrop = element('div', 'image-composition-backdrop');
  const background = imageSourceOf(cells.backgroundimage);
  const texture = imageSourceOf(cells.textureimage);

  if (background) {
    const alt = config.backgroundImageAlt || (background.img?.getAttribute('alt') ?? '').trim();
    const picture = optimizedPicture(background, alt, BACKDROP_BREAKPOINTS);
    picture.classList.add('image-composition-background');
    if (!alt) picture.setAttribute('aria-hidden', 'true');
    const overlay = element('div', 'image-composition-overlay');
    overlay.setAttribute('aria-hidden', 'true');
    backdrop.append(picture, overlay);
  }
  if (texture) {
    const picture = optimizedPicture(texture, '', BACKDROP_BREAKPOINTS);
    picture.classList.add('image-composition-texture');
    picture.setAttribute('aria-hidden', 'true');
    backdrop.append(picture);
  }
  return { backdrop, hasBackgroundImage: Boolean(background) };
}

/* ================================================== 7. content and CTAs */

/**
 * The title heading, or null when not authored.
 * @param {object} config
 * @param {Element} cell The authored title cell
 * @returns {HTMLElement|null}
 */
function buildTitle(config, cell) {
  if (!config.title) return null;
  const classes = ['image-composition-title', config.titleWeight];
  const heading = element(config.titleType, classes, config.title);
  adoptInstrumentation(cell, heading);
  return heading;
}

/**
 * The description, built from the authored rich text nodes (nothing re-parsed as
 * HTML; images inside it stay there), or null when empty.
 * @param {object} config
 * @param {Element} cell The authored description cell
 * @returns {HTMLElement|null}
 */
function buildDescription(config, cell) {
  if (!cell || !(textOf(cell) || cell.querySelector('picture, img'))) return null;
  const description = element('div', ['image-composition-description', config.descriptionSize]);
  adoptInstrumentation(cell, description);
  description.append(...cell.childNodes);
  return description;
}

/**
 * One CTA link in its button wrapper, or null when it has no safe link or no name.
 * The link carries the link field's instrumentation; an authored CTA text sits in a
 * label inside it that carries the text field's (one element holds one field).
 * @param {object} cta From normalizeCta
 * @param {Element} cell The authored link cell
 * @param {Element} [textCell] The authored CTA text cell
 * @returns {HTMLElement|null}
 */
function buildCta(cta, cell, textCell) {
  if (!hasCta(cta)) return null;
  const link = element('a', ctaClassesOf(cta));
  if (textCell && textOf(textCell)) {
    const label = element('span', 'image-composition-cta-label', cta.text);
    adoptInstrumentation(textCell, label);
    link.append(label);
  } else {
    link.textContent = cta.text;
  }
  if (cta.arrow) {
    // the arrow icon (icons/arrow-right.svg, painted in the text colour by the CSS)
    const icon = element('span', 'image-composition-cta-icon');
    icon.setAttribute('aria-hidden', 'true');
    link.append(icon);
  }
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
 * The text column: title and description, then the CTA row.
 * @param {object} config
 * @param {Object<string, Element>} cells
 * @returns {HTMLElement}
 */
function buildContent(config, cells) {
  const content = element('div', 'image-composition-content');
  const text = element('div', 'image-composition-text');
  text.append(...[
    buildTitle(config, cells.title),
    buildDescription(config, cells.description),
  ].filter(Boolean));
  if (text.childElementCount) content.append(text);

  const ctas = [
    buildCta(config.primaryCta, cells.primarycta, cells.primaryctatext),
    buildCta(config.secondaryCta, cells.secondarycta, cells.secondaryctatext),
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
 * Turns an item row into a placed photo: item > parallax layer > float layer > picture.
 * The row element itself is kept, so its editor instrumentation stays.
 * @param {{row: Element, source: object, alt: string, treatment: string}} item From readItem
 * @param {number} slot 1 to 9
 */
function decoratePhoto(item, slot) {
  const { row, source, alt } = item;
  const picture = optimizedPicture(source, alt, PHOTO_BREAKPOINTS);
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
 * The photo layer, behind the content, and the items that cannot be shown. On the
 * page, those items are left out (with a console warning). In the editor they become
 * marked placeholders in their own list below the content, in authoring order, so
 * authors can see and select them (the photo layer is behind the content); the list
 * starts with a count when the collage has fewer than nine images.
 * @param {Element[]} rows Item rows in authoring order
 * @param {boolean} editor
 * @returns {{collage: HTMLElement, unplaced: HTMLElement|null, photoCount: number}}
 */
function buildCollage(rows, editor) {
  const collage = element('div', 'image-composition-collage');
  // an item has an image to show when readItem found one (an <img> or a link to an image)
  const hasImage = (item) => Boolean(item.source);
  const { placed, missing, extra } = assignSlots(rows.map(readItem), hasImage);

  placed.forEach((item, index) => decoratePhoto(item, index + 1));
  collage.append(...placed.map((item) => item.row));

  let unplaced = null;
  const tooFew = placed.length < MAX_IMAGES;
  if (editor && (missing.length || extra.length || tooFew)) {
    missing.forEach((item) => markUnplaced(item.row, NOTE_MISSING_IMAGE));
    extra.forEach((item) => markUnplaced(item.row, NOTE_EXTRA_IMAGE));
    const shown = new Set(placed.map((item) => item.row));
    unplaced = element('div', 'image-composition-unplaced');
    if (tooFew) {
      unplaced.append(element('p', ['image-composition-note', 'image-composition-count'], noteFewImages(placed.length)));
    }
    unplaced.append(...rows.filter((row) => !shown.has(row)));
  } else if (missing.length || extra.length) {
    // eslint-disable-next-line no-console
    console.warn(`image-composition: ${missing.length} item(s) without an image and ${extra.length} beyond nine are not shown.`);
  }
  return { collage, unplaced, photoCount: placed.length };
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

/* ============================================================= 10. zig-zag */

/*
 * Zig-zag animation: each photo floats up and down on its own duration and start
 * (image-composition.css, section 08). The pause / play button (section 12) stops it.
 */

/**
 * Pauses the zig-zag while the block is off screen: is-offscreen on the block, which
 * image-composition.css uses to pause the float, so it does no work nobody sees. It
 * goes on where it stopped when the block comes back. Separate from is-paused, so
 * the visitor's pause is kept either way.
 * @param {Element} block
 */
function pauseWhenOffscreen(block) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!block.isConnected) {
      // the block was replaced (e.g. re-decorated): let the observer go
      observer.disconnect();
      return;
    }
    block.classList.toggle('is-offscreen', !entry.isIntersecting);
  });
  observer.observe(block);
}

/* ============================================================ 11. parallax */

/** Native scroll-driven animations; where present, the CSS view timeline moves the images. */
const NATIVE_SCROLL_TIMELINE = '(animation-timeline: view()) and (animation-range: entry)';

/**
 * The scroll parallax fallback, for browsers without scroll-driven animations: writes the
 * block's scroll progress (scrollProgress, -1 to 1) as --image-composition-parallax-progress,
 * which image-composition.css turns into each image's translate. As in the approved
 * Image Collage: only while the block is on screen, at most one read of its box per
 * animation frame, written only when it changes, and not while the images are paused.
 * Not set up for reduced motion, where the native animation is supported, or in the
 * editor (its edit mode shows no motion).
 * @param {Element} block
 * @returns {() => void} catches the images up with the scroll position (after a pause)
 */
function followScroll(block) {
  let frame = 0;
  let last = '';
  let listening = null; // AbortController of the scroll and resize listeners
  let observer = null;

  const stop = () => {
    listening?.abort();
    listening = null;
  };

  const update = () => {
    frame = 0;
    if (!block.isConnected) {
      // the block was replaced (e.g. re-decorated): let everything go
      stop();
      observer?.disconnect();
      return;
    }
    if (block.classList.contains('is-paused')) return;
    const { top, height } = block.getBoundingClientRect();
    const progress = scrollProgress(top, height, window.innerHeight).toFixed(4);
    if (progress !== last) {
      last = progress;
      block.style.setProperty('--image-composition-parallax-progress', progress);
    }
  };

  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(update);
  };

  const start = () => {
    if (listening) return;
    listening = new AbortController();
    const options = { passive: true, signal: listening.signal };
    window.addEventListener('scroll', schedule, options);
    window.addEventListener('resize', schedule, options);
    schedule();
  };

  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) start();
    else stop();
  });
  observer.observe(block);
  return schedule;
}

/**
 * Sets up the parallax fallback when the Image animation needs it and nothing else
 * already moves (or deliberately stills) the images.
 * @param {Element} block
 * @param {object} config
 * @param {{editor: boolean, photoCount: number}} context
 * @returns {(() => void) | null} catches the images up with the scroll (followScroll)
 */
function setUpParallax(block, config, { editor, photoCount }) {
  if (!photoCount || editor || !hasParallax(config.imageAnimation)) return null;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  if (window.CSS?.supports?.(NATIVE_SCROLL_TIMELINE)) return null;
  return followScroll(block);
}

/* ================================================== 12. pause / play button */

/**
 * The pause / play button of the zig-zag (WCAG 2.2.2: it moves on its own without end).
 * It toggles is-paused on the block, which stops the zig-zag and the parallax where
 * they are; playing again catches the parallax up with the scroll. Its name says what
 * it does next. image-composition.css hides it where nothing moves (reduced motion,
 * the editor's edit mode).
 * @param {Element} block
 * @param {(() => void) | null} onPlay called when the images play again
 * @returns {HTMLButtonElement}
 */
function buildAnimationToggle(block, onPlay) {
  const button = element('button', ['button', 'secondary', 'image-composition-toggle']);
  button.type = 'button';
  button.setAttribute('aria-label', LABEL_PAUSE);
  button.addEventListener('click', () => {
    const paused = block.classList.toggle('is-paused');
    button.setAttribute('aria-label', paused ? LABEL_PLAY : LABEL_PAUSE);
    if (!paused) onPlay?.();
  });
  return button;
}

/* =================================================== 13. animation trigger */

/**
 * Animation trigger On page load (motion-on-load, Additional properties): the site's
 * block animation (setupBlockAnimation in scripts.js, after decorate) waits until the
 * block scrolls into view; this plays it as soon as it is set up instead. Nothing to
 * do without an Animation type, in the editor or with reduced motion, where the site
 * doesn't set it up. Motion speed is CSS only (image-composition.css, section 13).
 * @param {Element} block
 * @param {boolean} editor
 */
function playAnimationOnLoad(block, editor) {
  const { classList } = block;
  const animated = [...classList].some((name) => name.startsWith('animate-') && name !== 'animate-none');
  if (!classList.contains('motion-on-load') || !animated || editor) return;
  if (classList.contains('hide-block')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new MutationObserver(() => {
    if (!classList.contains('animate-ready')) return;
    observer.disconnect();
    // two frames, so the hidden start state is painted first and the transition runs
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => classList.add('animate-in'));
    });
  });
  observer.observe(block, { attributes: true, attributeFilter: ['class'] });
}

/* ============================================================ 14. decorate */

/**
 * Loads and decorates the Image Composition block.
 * DOM order is backdrop, content, the pause / play button (zig-zag modes), collage
 * (then, in the editor only, the items that cannot be shown), so the heading is read
 * before the photos and the button follows the CTAs in tab order; CSS puts the photos
 * visually behind the content.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const editor = isEditor();
  const { raw, cells, items } = readRows(block);
  const cellHeading = cells.title?.querySelector('h1, h2, h3, h4, h5, h6')?.tagName ?? '';
  const config = normalizeConfig(raw, { cellHeading });

  const { backdrop, hasBackgroundImage } = buildBackdrop(cells, config);
  const content = buildContent(config, cells);
  const { collage, unplaced, photoCount } = buildCollage(items, editor);
  applyTreatments(collage, config);

  block.classList.add(...blockClassesOf(config, { hasBackgroundImage, hasPhotos: photoCount > 0 }));
  const catchUp = setUpParallax(block, config, { editor, photoCount });
  const zigzag = photoCount > 0 && hasZigzag(config.imageAnimation);
  const toggle = zigzag ? buildAnimationToggle(block, catchUp) : null;
  if (zigzag) pauseWhenOffscreen(block);
  playAnimationOnLoad(block, editor);
  block.replaceChildren(...[backdrop, content, toggle, collage, unplaced].filter(Boolean));
}
