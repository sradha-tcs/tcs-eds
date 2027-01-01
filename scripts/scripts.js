import {
  buildBlock,
  decorateBlock,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadCSS,
  sampleRUM,
} from './aem.js';
// TCS proxy section: TCS section properties, applied after the OOTB decorateSections()
import decorateProxySections from '../blocks/tcs-proxy/proxy-section/proxy-section.js';
// Columns Container sections: marked before decorateSections(), then their content
// wrapped in a columns-container block
import buildColumnsSections, {
  prepareColumnsSections,
} from '../blocks/tcs-containers/columns-container/columns-sections.js';

/**
 * Blocks that live in a grouping folder under /blocks.
 * Key: block name (the block's CSS class), value: folder path relative to /blocks.
 * Blocks not listed here are loaded from /blocks/{name}/{name}.js|css.
 */
const BLOCK_PATHS = {
  header: 'tcs-structure/header',
  footer: 'tcs-structure/footer',
  fragment: 'tcs-containers/fragment',
  'columns-container': 'tcs-containers/columns-container',
  'column-break': 'tcs-containers/column-break',
  embed: 'tcs-containers/embed',
  modal: 'tcs-content/modal',
  separator: 'tcs-content/separator',
  video: 'tcs-content/video',
  'history-timeline': 'tcs-content/history-timeline',
  'proxy-button': 'tcs-proxy/proxy-button',
  'proxy-text': 'tcs-proxy/proxy-text',
  testimonial: 'tcs-content/testimonial',
};

/**
 * Returns the folder (relative to /blocks) that holds a block's code.
 * @param {string} blockName The block name
 * @returns {string} The folder path
 */
export function getBlockPath(blockName) {
  return BLOCK_PATHS[blockName] || blockName;
}

/*
 * Block options from the "Additional properties" tab
 * (models/_additional-properties.json). Universal Editor renders them as
 * block classes; styles/block-options.css styles them, the code below adds
 * the behaviour (anchor id and animation).
 */
const ANCHOR_CLASS = /^anchor-[a-z0-9]+(-[a-z0-9]+)*$/;
const ANIMATION_TYPES = [
  'animate-fade-in', 'animate-fade-up', 'animate-fade-down', 'animate-fade-left',
  'animate-fade-right', 'animate-slide-up', 'animate-slide-down', 'animate-slide-left',
  'animate-slide-right', 'animate-scale-in',
];
// keep in sync with --animation-duration in styles/block-options.css
const ANIMATION_DURATION_MS = 600;
// Motion Speed and Animation Trigger: optional classes, offered only by the
// blocks whose dialog has those fields (today Proxy Button); without them a
// block animates at the default speed when it scrolls into view
const MOTION_SPEEDS_MS = { 'motion-fast': 300, 'motion-slow': 900 };
const MOTION_ON_LOAD = 'motion-on-load';
const ANIMATION_STAGGER_MS = 100;
const ANIMATION_STAGGER_MAX_ITEMS = 10;

/**
 * True when the page is open in Universal Editor (AEM adds data-aue-* attributes).
 * @returns {boolean}
 */
export function isEditor() {
  return !!document.querySelector('[data-aue-resource]');
}

/**
 * Anchor ID option: sets the block's anchor-* class as its id, so #anchor-… links reach it.
 * @param {Element} block The block element
 */
function decorateBlockAnchor(block) {
  const anchor = [...block.classList].find((name) => ANCHOR_CLASS.test(name));
  if (!anchor || block.id === anchor) return;
  if (document.getElementById(anchor)) {
    // eslint-disable-next-line no-console
    console.warn(`Anchor ID "${anchor}" is used by more than one block; only the first one gets it.`);
    return;
  }
  block.id = anchor;
}

/**
 * Scrolls to the block when the page was opened with its #anchor-… link.
 * The browser can't do it itself because the id is set after page load.
 * @param {Element} block The block element
 */
function scrollToBlockAnchor(block) {
  if (block.id && window.location.hash === `#${block.id}`) {
    requestAnimationFrame(() => block.scrollIntoView());
  }
}

/**
 * The parts of a decorated block that animate one after another:
 * list items, rows (cards, accordion items, fragment sections) or the cells of a
 * single row (columns). Falls back to the block's only child.
 * @param {Element} block The decorated block element
 * @returns {Element[]}
 */
function getAnimationItems(block) {
  const children = [...block.children];
  if (children.length > 1) return children;
  const [only] = children;
  if (!only) return [];
  if (only.children.length > 1) return [...only.children];
  return [only];
}

/**
 * Animation option: hides the block's items until the block scrolls into view
 * (or, with Animation Trigger On Page Load, until it is ready), then plays the
 * chosen animation at the chosen Motion Speed, staggering repeated items.
 * Skipped in the editor and when the visitor prefers reduced motion.
 * @param {Element} block The decorated block element
 */
function setupBlockAnimation(block) {
  const type = ANIMATION_TYPES.find((name) => block.classList.contains(name));
  if (!type
    || block.classList.contains('animate-ready')
    || block.classList.contains('hide-block')
    || isEditor()
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || !('IntersectionObserver' in window)) return;

  const items = getAnimationItems(block);
  if (!items.length) return;
  items.forEach((item, i) => {
    item.classList.add('animate-item');
    const delay = Math.min(i, ANIMATION_STAGGER_MAX_ITEMS) * ANIMATION_STAGGER_MS;
    item.style.setProperty('--animation-delay', `${delay}ms`);
  });
  block.classList.add('animate-ready');

  const speed = Object.keys(MOTION_SPEEDS_MS).find((name) => block.classList.contains(name));
  const duration = speed ? MOTION_SPEEDS_MS[speed] : ANIMATION_DURATION_MS;
  const play = () => {
    block.classList.add('animate-in');
    const lastIndex = Math.min(items.length - 1, ANIMATION_STAGGER_MAX_ITEMS);
    const lastDelay = lastIndex * ANIMATION_STAGGER_MS;
    // lifts the overflow clip that prevents sideways scrolling during the animation
    setTimeout(() => block.classList.add('animate-done'), duration + lastDelay + 50);
  };

  if (block.classList.contains(MOTION_ON_LOAD)) {
    // two frames: the hidden start state is painted first, so the transition runs
    requestAnimationFrame(() => requestAnimationFrame(play));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    play();
  }, { rootMargin: '0px 0px -10% 0px' });
  observer.observe(block);
}

/**
 * Loads JS and CSS for a block, resolving grouped block folders.
 * Same behaviour as loadBlock in aem.js, which only supports /blocks/{name}/.
 * @param {Element} block The block element
 */
export async function loadBlock(block) {
  const status = block.dataset.blockStatus;
  if (status !== 'loading' && status !== 'loaded') {
    block.dataset.blockStatus = 'loading';
    const { blockName } = block.dataset;
    const base = `${window.hlx.codeBasePath}/blocks/${getBlockPath(blockName)}/${blockName}`;
    decorateBlockAnchor(block);
    try {
      const cssLoaded = loadCSS(`${base}.css`);
      const decorationComplete = (async () => {
        try {
          const mod = await import(`${base}.js`);
          if (mod.default) await mod.default(block);
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error(`failed to load module for ${blockName}`, error);
        }
      })();
      await Promise.all([cssLoaded, decorationComplete]);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`failed to load block ${blockName}`, error);
    }
    setupBlockAnimation(block);
    scrollToBlockAnchor(block);
    block.dataset.blockStatus = 'loaded';
  }
  return block;
}

/**
 * Loads all blocks in a section.
 * @param {Element} section The section element
 * @param {Function} loadCallback Optional callback once blocks are loaded
 */
export async function loadSection(section, loadCallback) {
  const status = section.dataset.sectionStatus;
  if (!status || status === 'initialized') {
    section.dataset.sectionStatus = 'loading';
    const blocks = [...section.querySelectorAll('div.block')];
    for (let i = 0; i < blocks.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await loadBlock(blocks[i]);
    }
    if (loadCallback) await loadCallback(section);
    section.dataset.sectionStatus = 'loaded';
    section.style.display = null;
  }
}

/**
 * Loads all sections.
 * @param {Element} element The parent element of sections to load
 */
export async function loadSections(element) {
  const sections = [...element.querySelectorAll('div.section')];
  for (let i = 0; i < sections.length; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await loadSection(sections[i]);
    if (i === 0 && sampleRUM.enhance) {
      sampleRUM.enhance();
    }
  }
}

/**
 * Loads a block named 'header' into header
 * @param {Element} header header element
 */
async function loadHeader(header) {
  const headerBlock = buildBlock('header', '');
  header.append(headerBlock);
  decorateBlock(headerBlock);
  return loadBlock(headerBlock);
}

/**
 * Loads a block named 'footer' into footer
 * @param {Element} footer footer element
 */
async function loadFooter(footer) {
  const footerBlock = buildBlock('footer', '');
  footer.append(footerBlock);
  decorateBlock(footerBlock);
  return loadBlock(footerBlock);
}

/**
 * Moves all the attributes from a given elmenet to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveAttributes(from, to, attributes) {
  if (!attributes) {
    // eslint-disable-next-line no-param-reassign
    attributes = [...from.attributes].map(({ nodeName }) => nodeName);
  }
  attributes.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value) {
      to?.setAttribute(attr, value);
      from.removeAttribute(attr);
    }
  });
}

/**
 * Move instrumentation attributes from a given element to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveInstrumentation(from, to) {
  moveAttributes(
    from,
    to,
    [...from.attributes]
      .map(({ nodeName }) => nodeName)
      .filter((attr) => attr.startsWith('data-aue-') || attr.startsWith('data-richtext-')),
  );
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks() {
  try {
    // TODO: add auto block, if needed
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates formatted links to style them as buttons.
 * @param {HTMLElement} main The main container element
 */
export function decorateButtons(main) {
  main.querySelectorAll('p a[href]').forEach((a) => {
    a.title = a.title || a.textContent;
    const p = a.closest('p');
    const text = a.textContent.trim();

    // quick structural checks
    if (a.querySelector('img') || p.textContent.trim() !== text) return;

    // skip URL display links
    try {
      if (new URL(a.href).href === new URL(text, window.location).href) return;
    } catch { /* continue */ }

    // require authored formatting for buttonization
    const strong = a.closest('strong');
    const em = a.closest('em');
    if (!strong && !em) return;

    p.className = 'button-wrapper';
    a.className = 'button';
    if (strong && em) { // high-impact call-to-action
      a.classList.add('accent');
      const outer = strong.contains(em) ? strong : em;
      outer.replaceWith(a);
    } else if (strong) {
      a.classList.add('primary');
      strong.replaceWith(a);
    } else {
      a.classList.add('secondary');
      em.replaceWith(a);
    }
  });
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
// eslint-disable-next-line import/prefer-default-export
export function decorateMain(main) {
  decorateIcons(main);
  buildAutoBlocks(main);
  prepareColumnsSections(main);
  decorateSections(main);
  decorateProxySections(main);
  buildColumnsSections(main);
  decorateBlocks(main);
  decorateButtons(main);
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  document.documentElement.lang = 'en';
  decorateTemplateAndTheme();
  const main = doc.querySelector('main');
  if (main) {
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Links to a /modal/ page open the page in a modal (blocks/tcs-content/modal).
 * One delegated listener; the modal code loads on the first such click. A click with a
 * modifier key (open in a new tab or window) keeps the browser's behaviour.
 * @param {Document} doc
 */
function autolinkModals(doc) {
  doc.addEventListener('click', async (e) => {
    const link = e.target.closest('a[href]');
    if (e.defaultPrevented || !link || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.includes('/modal/')) return;
    e.preventDefault();
    const { openModal } = await import(`${window.hlx.codeBasePath}/blocks/${getBlockPath('modal')}/modal.js`);
    openModal(url.pathname, { opener: link });
  });
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  autolinkModals(doc);
  loadHeader(doc.querySelector('header'));

  const main = doc.querySelector('main');
  await loadSections(main);

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadFooter(doc.querySelector('footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();
}

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  // eslint-disable-next-line import/no-cycle
  window.setTimeout(() => import('./delayed.js'), 3000);
  // load anything that can be postponed to the latest here
}

async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();
