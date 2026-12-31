/*
 * Conversation Canvas: an "ask us" panel with a title, a search bar and quick actions.
 * The search bar floats at the bottom of the window once scrolled past and docks on the
 * next Canvas (canvas-controller.js). Primary (sticky) is only a docked search bar with
 * the site navigation. See README.md for the content model and the rendered DOM.
 */
import { toClassName } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  isSafeUrl, localeRoot, prefersReducedMotion, toSitePath, uniqueId,
} from '../../../scripts/utils.js';
import registerCanvas from './canvas-controller.js';
import buildNavigation from './canvas-nav.js';
import buildSearchForm from './canvas-search.js';
import LABELS from './canvas-labels.js';

/** The key-value rows the block reads (keys lower-cased, without hyphens). */
const FIELDS = [
  'classes', 'bgstyle', 'backgroundimage', 'icon', 'iconalt', 'eyebrow', 'title', 'titlesize',
  'text', 'menurootpath', 'menudepth', 'searchplaceholder', 'searchaudioicon',
  'searchaudioiconalt', 'searchbuttonstyle', 'searchbuttonlabel', 'searchpage', 'searchbuttonicon',
];
const STYLES = ['primary', 'secondary'];
const TITLE_SIZES = ['bigger', 'medium'];
const BUTTON_VIEWS = ['button', 'icon', 'link'];
const BUTTON_TYPES = ['primary', 'secondary', 'tertiary'];
const BUTTON_ICONS = ['arrow-right', 'chevron-right', 'chevron-down', 'search'];
const MENU_DEPTHS = [1, 2, 3];
const DESKTOP = '(width >= 75rem)';
const SPACING = {
  pl: 'paddingInlineStart',
  pr: 'paddingInlineEnd',
  pt: 'paddingBlockStart',
  pb: 'paddingBlockEnd',
  ml: 'marginInlineStart',
  mr: 'marginInlineEnd',
  mt: 'marginBlockStart',
  mb: 'marginBlockEnd',
};

const normalize = (text) => toClassName(text || '').replace(/-/g, '');
const textOf = (cell) => cell?.textContent.trim() || '';
const iconBase = () => `${window.hlx?.codeBasePath || ''}/icons`;

/* ------------------------------------------------------------------ authored content */

/**
 * Reads the key-value rows and the button item rows.
 * @param {Element} block
 * @returns {{ config: Object<string, Element>, buttonRows: Element[] }} config: value cells
 */
function readBlock(block) {
  const config = {};
  const buttonRows = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    const key = cells.length === 2 ? normalize(cells[0].textContent) : '';
    if (row.dataset.aueModel === 'conversation-canvas-button') buttonRows.push(row);
    else if (FIELDS.includes(key)) [, config[key]] = cells;
    else if (row.querySelector('a[href]')) buttonRows.push(row);
  });
  return { config, buttonRows };
}

/** The href of a link field (an <a>, or the path as text). */
const hrefOf = (cell) => cell?.querySelector('a[href]')?.getAttribute('href') || textOf(cell);

/**
 * The image of an image field: the delivered <picture>/<img> (moved), or an <img> built
 * from a link or URL.
 * @param {Element|undefined} cell
 * @param {string} [alt] Alt text; '' keeps an authored alt, else sets alt=""
 * @returns {Element|null}
 */
function imageOf(cell, alt = '') {
  if (!cell) return null;
  let image = cell.querySelector('picture, img');
  if (!image) {
    const src = hrefOf(cell);
    if (!src || !isSafeUrl(src)) return null;
    image = document.createElement('img');
    image.src = src;
    image.loading = 'lazy';
  }
  const img = image.tagName === 'IMG' ? image : image.querySelector('img');
  if (alt) img.alt = alt;
  else if (!img.hasAttribute('alt')) img.alt = '';
  return image;
}

/* ------------------------------------------------------------------ quick actions */

/**
 * One quick action: a pill, a button, an icon button or a text link.
 * View and type come from the item's cells, else from the link formatting
 * (bold = primary, italic = secondary); defaults Button and Primary.
 * @param {Element} row A button item row
 * @param {boolean} pills True when the quick actions show as pills
 * @returns {HTMLLIElement|null} null when the item has no (safe) link yet
 */
function buildAction(row, pills) {
  const source = row.querySelector('a[href]');
  const href = source?.getAttribute('href');
  if (!source || !isSafeUrl(href)) return null;
  const values = [...row.children].filter((cell) => !cell.contains(source))
    .map((cell) => textOf(cell).toLowerCase()).filter(Boolean);
  const formatted = (source.closest('strong') && 'primary') || (source.closest('em') && 'secondary');
  const view = values.find((value) => BUTTON_VIEWS.includes(value)) || 'button';
  const type = values.find((value) => BUTTON_TYPES.includes(value)) || formatted || 'primary';
  const icon = values.find((value) => BUTTON_ICONS.includes(value));

  const text = source.textContent.trim();
  const link = document.createElement('a');
  link.href = href;
  if (source.title && source.title !== text) link.title = source.title;
  if (pills) {
    link.className = 'conversation-canvas-pill';
    link.textContent = text;
  } else if (view === 'link') {
    link.className = 'conversation-canvas-link';
    link.textContent = text;
  } else if (view === 'icon' && icon) {
    // the text names the button for screen readers; only the icon shows
    link.className = `button ${type} conversation-canvas-icon-button`;
    link.style.setProperty('--conversation-canvas-icon', `url('${iconBase()}/${icon}.svg')`);
    const name = document.createElement('span');
    name.className = 'conversation-canvas-visually-hidden';
    name.textContent = text;
    link.append(name);
  } else {
    link.className = `button ${type}`;
    link.textContent = text;
  }
  const li = document.createElement('li');
  moveInstrumentation(row, li);
  li.append(link);
  return li;
}

/**
 * The quick actions list. In Universal Editor an item without a link yet is shown as a
 * selectable hint, so authors can find it.
 * @param {Element} block
 * @param {Element[]} rows Button item rows
 * @returns {HTMLUListElement|null}
 */
function buildActions(block, rows) {
  const pills = block.classList.contains('action-pills')
    || (!block.classList.contains('action-buttons') && !!block.closest('main'));
  const items = rows.map((row) => {
    const li = buildAction(row, pills);
    if (li || !row.hasAttribute('data-aue-resource')) return li;
    const hint = document.createElement('li');
    hint.className = 'conversation-canvas-editor-item';
    hint.textContent = LABELS.itemHint;
    moveInstrumentation(row, hint);
    return hint;
  }).filter(Boolean);
  if (!items.length) return null;
  const list = document.createElement('ul');
  list.className = `conversation-canvas-actions${pills ? ' conversation-canvas-pills' : ''}`;
  list.append(...items);
  return list;
}

/* ------------------------------------------------------------------ intro */

/**
 * Lets the title appear word by word when it scrolls into view.
 * A title already in view when the page opens is shown as it is (no delay for LCP).
 * Skipped in the editor and when the visitor prefers reduced motion.
 * @param {HTMLHeadingElement} title
 */
function revealTitle(title) {
  if (prefersReducedMotion() || isEditor() || !('IntersectionObserver' in window)) return;
  const words = title.textContent.trim().split(/\s+/);
  title.replaceChildren(...words.flatMap((word, index) => {
    const span = document.createElement('span');
    span.className = 'conversation-canvas-title-word';
    span.style.setProperty('--conversation-canvas-word', index);
    span.textContent = word;
    return index ? [' ', span] : [span];
  }));
  let first = true;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.boundingClientRect.height) return;
    if (entry.isIntersecting) {
      if (!first) title.classList.add('conversation-canvas-title-revealed');
      observer.disconnect();
    } else if (first) {
      title.classList.add('conversation-canvas-title-hidden');
    }
    first = false;
  });
  observer.observe(title);
}

/**
 * Icon, eyebrow, title (always an h2) and text; each only when authored.
 * @param {Object<string, Element>} config
 * @returns {HTMLDivElement|null}
 */
function buildIntro(config) {
  const intro = document.createElement('div');
  intro.className = 'conversation-canvas-intro';
  const icon = imageOf(config.icon, textOf(config.iconalt));
  if (icon) {
    const wrapper = document.createElement('div');
    wrapper.className = 'conversation-canvas-icon';
    wrapper.append(icon);
    intro.append(wrapper);
  }
  if (textOf(config.eyebrow)) {
    const eyebrow = document.createElement('p');
    eyebrow.className = 'conversation-canvas-eyebrow';
    eyebrow.textContent = textOf(config.eyebrow);
    intro.append(eyebrow);
  }
  if (textOf(config.title)) {
    const title = document.createElement('h2');
    title.className = 'conversation-canvas-title';
    title.textContent = textOf(config.title);
    revealTitle(title);
    intro.append(title);
  }
  if (textOf(config.text)) {
    const text = document.createElement('div');
    text.className = 'conversation-canvas-text';
    text.append(...config.text.childNodes);
    intro.append(text);
  }
  return intro.children.length ? intro : null;
}

/* ------------------------------------------------------------------ search bar and menu */

/** The settings of the site navigation (menu root and depth). */
function menuSettings(config) {
  // the query index lists published paths, so an author path (/content/<site>/…) is converted
  const root = hrefOf(config.menurootpath);
  const rootPath = root ? toSitePath(new URL(root, window.location.href).pathname) : '';
  const depth = Number.parseInt(textOf(config.menudepth), 10);
  return {
    root: rootPath || localeRoot(toSitePath(window.location.pathname)) || '/',
    depth: MENU_DEPTHS.includes(depth) ? depth : MENU_DEPTHS[0],
  };
}

/** The search form settings from the authored fields. */
function searchSettings(config, id) {
  const audioIcon = imageOf(config.searchaudioicon);
  const audioLabel = textOf(config.searchaudioiconalt)
    || audioIcon?.querySelector('img')?.getAttribute('alt')?.trim()
    || audioIcon?.getAttribute('alt')?.trim();
  const type = normalize(textOf(config.searchbuttonstyle));
  return {
    id,
    placeholder: textOf(config.searchplaceholder),
    audioIcon,
    audioLabel: audioLabel || LABELS.searchByVoice,
    submitType: BUTTON_TYPES.includes(type) ? type : 'primary',
    submitLabel: textOf(config.searchbuttonlabel) || LABELS.submit,
    submitIcon: imageOf(config.searchbuttonicon),
    searchPage: hrefOf(config.searchpage),
    iconBase: iconBase(),
  };
}

/**
 * The button that shows or hides a navigation (desktop only, see the CSS).
 * @param {string} controls Id of the navigation
 * @param {boolean} expanded
 * @returns {HTMLButtonElement}
 */
function buildMenuToggle(controls, expanded) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'conversation-canvas-menu-toggle';
  toggle.setAttribute('aria-label', LABELS.menu);
  toggle.setAttribute('aria-controls', controls);
  toggle.setAttribute('aria-expanded', String(expanded));
  return toggle;
}

/**
 * Puts a suggested question in a search field as if it was typed (the submit button turns
 * on and the other bars get it too), then moves the focus there, ready to send.
 * @param {HTMLInputElement} input
 * @param {string} question
 */
function fillQuestion(input, question) {
  input.value = question;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
}

/** The open menu keeps this far from the bottom of the window (px). */
const MENU_WINDOW_MARGIN = 24;

/**
 * Places the open menu: when the pills below the bar would leave the window, the bar moves
 * up just enough (the CSS reads --conversation-canvas-menu-lift).
 * @param {HTMLElement} row
 * @param {HTMLElement} menu
 */
function placeMenu(row, menu) {
  row.style.removeProperty('--conversation-canvas-menu-lift');
  const overflow = menu.getBoundingClientRect().bottom - (window.innerHeight - MENU_WINDOW_MARGIN);
  if (overflow > 0) row.style.setProperty('--conversation-canvas-menu-lift', `${Math.round(overflow)}px`);
}

/**
 * The search bar of Default and Secondary: menu button, site menu and search form.
 * The menu opens below the bar, over a frosted backdrop. It closes on Escape, a click
 * outside, focus leaving the bar, and scrolling.
 * @param {Object<string, Element>} config
 * @param {string} id
 * @returns {HTMLDivElement}
 */
function buildSearchRow(config, id) {
  const row = document.createElement('div');
  row.className = 'conversation-canvas-search';
  const form = buildSearchForm(searchSettings(config, id));
  const input = form.querySelector('input');

  let close;
  const onSuggestion = (question) => {
    close();
    fillQuestion(input, question);
  };
  const navigation = buildNavigation({
    id: `${id}-menu`, ...menuSettings(config), name: LABELS.menu, onSuggestion,
  });
  const menu = navigation.element;
  menu.classList.add('conversation-canvas-menu');
  menu.hidden = true;
  const toggle = buildMenuToggle(menu.id, false);

  // the page listeners exist only while the menu is open
  let listeners = null;
  close = () => {
    navigation.close();
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    row.style.removeProperty('--conversation-canvas-menu-lift');
    listeners?.abort();
    listeners = null;
  };
  const open = () => {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener('pointerdown', (event) => {
      if (!row.contains(event.target)) close();
    }, { signal });
    window.addEventListener('scroll', close, { passive: true, signal });
    window.addEventListener('resize', () => placeMenu(row, menu), { signal });
    placeMenu(row, menu);
    navigation.load().then(() => {
      if (menu.hidden) return;
      navigation.reset();
      placeMenu(row, menu);
    });
  };

  toggle.addEventListener('click', () => (menu.hidden ? open() : close()));
  row.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || menu.hidden) return;
    close();
    toggle.focus();
  });
  row.addEventListener('focusout', (event) => {
    if (!menu.hidden && event.relatedTarget && !row.contains(event.relatedTarget)) close();
  });

  row.append(toggle, menu, form);
  return row;
}

/**
 * Primary (sticky): the search bar and the site navigation, fixed at the bottom.
 * The navigation shows from 1200px; it loads only then.
 * @param {Object<string, Element>} config
 * @param {string} id
 * @returns {HTMLDivElement}
 */
function buildDock(config, id) {
  const dock = document.createElement('div');
  dock.className = 'conversation-canvas-dock';
  const form = buildSearchForm(searchSettings(config, id));
  const input = form.querySelector('input');
  const onSuggestion = (question) => fillQuestion(input, question);
  const navigation = buildNavigation({
    id: `${id}-nav`, ...menuSettings(config), name: LABELS.siteNavigation, onSuggestion,
  });
  const nav = navigation.element;
  const toggle = buildMenuToggle(nav.id, true);
  toggle.addEventListener('click', () => {
    nav.hidden = !nav.hidden;
    toggle.setAttribute('aria-expanded', String(!nav.hidden));
  });

  const bar = document.createElement('div');
  bar.className = 'conversation-canvas-search';
  bar.append(toggle, form);
  dock.append(bar, nav);

  const desktop = window.matchMedia(DESKTOP);
  const loadOnDesktop = () => { if (desktop.matches) navigation.load(); };
  desktop.addEventListener('change', loadOnDesktop);
  loadOnDesktop();
  return dock;
}

/* ------------------------------------------------------------------ block options */

/** Padding and margin options (pl-400 …): only in the page content. */
function applySpacing(block) {
  if (!block.closest('main')) return;
  block.classList.forEach((name) => {
    const [, side, size] = /^(p[lrtb]|m[lrtb])-(\d+)$/.exec(name) || [];
    if (side) block.style[SPACING[side]] = size === '0' ? '0' : `var(--space-${size})`;
  });
}

/**
 * Animation options: the content (motion-*) and the background (bg-motion-*) appear when
 * the block scrolls into view, or at once with motion-on-load.
 * Skipped in the editor and when the visitor prefers reduced motion.
 */
function setupMotion(block) {
  const names = [...block.classList];
  const content = names.find((name) => /^motion-(fade|slide|scale)-/.test(name));
  const background = names.find((name) => name.startsWith('bg-motion-'));
  if ((!content && !background) || prefersReducedMotion() || isEditor()
    || !('IntersectionObserver' in window)) return;
  // the keyframes are named after the option: motion-fade-up -> conversation-canvas-fade-up
  if (content) {
    block.classList.add('conversation-canvas-motion-content');
    block.style.setProperty('--conversation-canvas-content-motion', content.replace(/^motion-/, 'conversation-canvas-'));
  }
  if (background) {
    block.classList.add('conversation-canvas-motion-background');
    block.style.setProperty('--conversation-canvas-background-motion', background.replace(/^bg-motion-/, 'conversation-canvas-bg-'));
  }
  block.classList.add('conversation-canvas-motion-ready');
  const play = () => block.classList.add('conversation-canvas-motion-in');
  if (block.classList.contains('motion-on-load')) {
    play();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    play();
  });
  observer.observe(block);
}

/* ------------------------------------------------------------------ hooks for scripts */

/**
 * Fills the suggestion list of a Secondary Canvas (for a personalisation script).
 * @param {Element} block The Canvas block
 * @param {Array<{ label: string, href?: string, active?: boolean }>} tags
 */
export function setConversationCanvasFilters(block, tags = []) {
  const list = block.querySelector('.conversation-canvas-filters');
  if (!list) return;
  list.replaceChildren(...tags.filter((tag) => tag?.label).map((tag) => {
    const safe = tag.href && isSafeUrl(tag.href);
    const control = document.createElement(safe ? 'a' : 'button');
    control.className = 'conversation-canvas-pill';
    control.textContent = tag.label;
    if (safe) {
      control.href = tag.href;
      if (tag.active) control.setAttribute('aria-current', 'true');
    } else {
      control.type = 'button';
      control.setAttribute('aria-pressed', String(!!tag.active));
    }
    const li = document.createElement('li');
    li.append(control);
    return li;
  }));
  list.hidden = !list.children.length;
}

/* ------------------------------------------------------------------ decorate */

/**
 * Loads and decorates the Conversation Canvas.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const { config, buttonRows } = readBlock(block);
  const id = uniqueId('conversation-canvas');

  // options that may come as rows (document authoring) instead of block classes
  const style = normalize(textOf(config.classes));
  if (STYLES.includes(style)) block.classList.add(style);
  block.classList.add(`conversation-canvas-bg-${toClassName(textOf(config.bgstyle)) || 'default'}`);
  const titleSize = normalize(textOf(config.titlesize));
  if (TITLE_SIZES.includes(titleSize)) block.classList.add(`conversation-canvas-title-${titleSize}`);
  applySpacing(block);

  if (block.classList.contains('primary')) {
    // Background style Dark: the design system's dark theme (styles/global.css)
    if (block.classList.contains('conversation-canvas-bg-dark')) block.classList.add('theme-dark');
    const dock = buildDock(config, id);
    block.replaceChildren(dock);
    registerCanvas({
      block, row: dock, slot: null, primary: true, floats: true,
    });
    return;
  }

  const children = [];
  const background = imageOf(config.backgroundimage);
  if (background) {
    const layer = document.createElement('div');
    layer.className = 'conversation-canvas-background';
    layer.append(background);
    children.push(layer);
    block.classList.add('conversation-canvas-has-background');
  }

  const content = document.createElement('div');
  content.className = 'conversation-canvas-content';
  const intro = buildIntro(config);
  if (intro) content.append(intro);

  const slot = document.createElement('div');
  slot.className = 'conversation-canvas-search-slot';
  const row = buildSearchRow(config, id);
  slot.append(row);
  content.append(slot);

  if (block.classList.contains('secondary')) {
    const filters = document.createElement('ul');
    filters.className = 'conversation-canvas-filters';
    filters.setAttribute('aria-label', LABELS.suggestions);
    filters.hidden = true;
    content.append(filters);
  }
  const actions = buildActions(block, buttonRows);
  if (actions) content.append(actions);

  block.replaceChildren(...children, content);
  setupMotion(block);
  registerCanvas({
    block, row, slot, primary: false, floats: !block.classList.contains('nofloat'),
  });
}
