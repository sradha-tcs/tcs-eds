/*
 * Conversation Canvas: an "ask us" block with a title, a search bar and quick actions.
 *
 * Canvas Styles (block classes):
 * - Default: a white panel with blue (left) and yellow (right) glows, the intro (icon,
 *   eyebrow, title, text), the search bar row with the site menu button, and quick actions.
 * - Secondary (.secondary): Default with the glows reversed and a suggestions list that a
 *   script fills with setConversationCanvasFilters().
 * - Primary (.primary): only a dock fixed at the bottom of the window, with the search bar
 *   and the site menu.
 *
 * The block is a key-value block: one row per field (field name | value), followed by one
 * row per Conversation Canvas Button. See README.md for the content model, the rendered DOM
 * and the floating journey (canvas-controller.js).
 */
import { getMetadata } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  hrefOf, imageOf, imgOf, isSafeUrl, normalizeKey, textOf,
} from '../../../scripts/utils.js';
import {
  LABELS, MAX_ACTIONS, STYLES, actionStyle, pageLink, parseMenuDepth, promptList, toSitePath,
} from './canvas-config.js';
import buildSearchForm, { createIcon } from './canvas-search.js';
import { createMenu, fillMenu, resetMenu } from './canvas-menu.js';
import registerCanvas from './canvas-controller.js';

/** The field rows the block reads, by normalized field name (see normalizeKey). */
const FIELDS = [
  'bgstyle', 'backgroundimage', 'icon', 'iconalt', 'eyebrow', 'title', 'titlesize', 'text',
  'menurootpath', 'menudepth', 'searchplaceholder', 'searchprompts', 'searchaudioicon',
  'searchaudioiconalt',
  'searchbuttonstyle', 'searchbuttontooltip', 'searchpage', 'searchbuttonicon',
];
const TITLE_SIZES = ['bigger', 'medium'];
const SEARCH_BUTTON_STYLES = ['primary', 'secondary', 'tertiary'];

let idCount = 0;

/** A new id, unique on the page: conversation-canvas-1, conversation-canvas-2, … */
function nextId() {
  idCount += 1;
  return `conversation-canvas-${idCount}`;
}

/* ------------------------------------------------------------------ authored content */

/**
 * Splits the block's rows into field values and button items.
 * A field row has two cells: the field name and its value.
 * @param {HTMLElement} block
 * @returns {{ fields: Object<string, HTMLElement>, items: HTMLElement[] }} fields: value cells
 */
function readRows(block) {
  const fields = {};
  const items = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    const isItem = row.dataset.aueModel === 'conversation-canvas-button';
    const key = cells.length === 2 && !isItem ? normalizeKey(cells[0].textContent) : '';
    if (FIELDS.includes(key)) {
      [, fields[key]] = cells;
    } else if (isItem || row.querySelector('a[href]')) {
      items.push(row);
    }
  });
  return { fields, items };
}

/* ------------------------------------------------------------------ panel parts */

/**
 * The decorative background: the authored image, or (without one) the blue and yellow
 * glows drawn by the block CSS.
 * @param {Object<string, HTMLElement>} fields
 * @returns {HTMLDivElement}
 */
function buildBackground(fields) {
  const background = document.createElement('div');
  background.className = 'conversation-canvas-background';
  background.setAttribute('aria-hidden', 'true');
  const image = imageOf(fields.backgroundimage);
  if (image) {
    imgOf(image).alt = '';
    background.classList.add('has-image');
    background.append(image);
  }
  return background;
}

/**
 * Icon, eyebrow, title (always a level 2 heading) and text, each only when authored.
 * @param {Object<string, HTMLElement>} fields
 * @returns {HTMLDivElement|null} null when nothing is authored
 */
function buildIntro(fields) {
  const intro = document.createElement('div');
  intro.className = 'conversation-canvas-intro';

  const icon = imageOf(fields.icon);
  if (icon) {
    // an icon without alt text is decoration
    imgOf(icon).alt = textOf(fields.iconalt) || imgOf(icon).alt || '';
    icon.classList.add('conversation-canvas-intro-icon');
    moveInstrumentation(fields.icon, icon);
    intro.append(icon);
  }

  const eyebrowText = textOf(fields.eyebrow);
  if (eyebrowText) {
    const eyebrow = document.createElement('p');
    eyebrow.className = 'conversation-canvas-eyebrow';
    eyebrow.textContent = eyebrowText;
    moveInstrumentation(fields.eyebrow, eyebrow);
    intro.append(eyebrow);
  }

  const titleText = textOf(fields.title);
  if (titleText) {
    const title = document.createElement('h2');
    title.className = 'conversation-canvas-title';
    const size = textOf(fields.titlesize).toLowerCase();
    if (TITLE_SIZES.includes(size)) title.classList.add(`conversation-canvas-title-${size}`);
    title.textContent = titleText;
    moveInstrumentation(fields.title, title);
    intro.append(title);
  }

  // the rich text cell is kept as it is, so its formatting and links stay
  if (textOf(fields.text)) {
    fields.text.className = 'conversation-canvas-text';
    intro.append(fields.text);
  }
  return intro.children.length ? intro : null;
}

/**
 * The texts of a field with several values ("Search bar prompts"): one list item each, or one
 * paragraph each when the values came as paragraphs.
 * @param {HTMLElement|undefined} cell
 * @returns {string[]}
 */
function textsOf(cell) {
  if (!cell) return [];
  const items = cell.querySelectorAll('li');
  const parts = items.length ? items : cell.querySelectorAll('p');
  return [...parts].map((part) => part.textContent.trim()).filter(Boolean);
}

/**
 * The search form, from the Search bar fields.
 * @param {Object<string, HTMLElement>} fields
 * @param {string} id A unique id for the field
 * @returns {HTMLFormElement}
 */
function buildSearch(fields, id) {
  const page = toSitePath(hrefOf(fields.searchpage));
  const style = textOf(fields.searchbuttonstyle).toLowerCase();
  return buildSearchForm({
    id,
    prompts: promptList(textOf(fields.searchplaceholder), textsOf(fields.searchprompts)),
    searchPage: page && isSafeUrl(page) ? pageLink(page, window.location.pathname) : '',
    buttonStyle: SEARCH_BUTTON_STYLES.includes(style) ? style : 'primary',
    buttonTooltip: textOf(fields.searchbuttontooltip),
    buttonImage: imgOf(imageOf(fields.searchbuttonicon)),
    voiceImage: imgOf(imageOf(fields.searchaudioicon)),
    voiceLabel: textOf(fields.searchaudioiconalt),
  });
}

/**
 * The site menu button, its menu and the blurred backdrop that covers the page while the
 * menu is open. The menu is loaded the first time it opens (or at once with `loadNow`, for
 * the Primary dock). Escape, a click outside the row, a click on the backdrop and moving
 * the focus out of the row close it.
 * @param {HTMLElement} row The row that holds the button and the menu
 * @param {Object<string, HTMLElement>} fields
 * @param {string} id A unique id prefix
 * @param {boolean} loadNow
 * @returns {{ backdrop: HTMLDivElement, toggle: HTMLButtonElement, nav: HTMLElement }}
 */
function buildMenu(row, fields, id, loadNow) {
  const nav = createMenu(`${id}-menu`);
  const options = {
    root: hrefOf(fields.menurootpath),
    depth: parseMenuDepth(textOf(fields.menudepth)),
  };
  let filled;
  const load = () => {
    filled = filled || fillMenu(nav, options);
    return filled;
  };

  // one name for both states; aria-expanded tells whether the menu is open
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'conversation-canvas-menu-toggle';
  toggle.setAttribute('aria-label', LABELS.menuName);
  toggle.setAttribute('aria-controls', nav.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.append(createIcon('menu'), createIcon('close-thin'));

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    row.classList.toggle('conversation-canvas-menu-open', open);
    if (!open) {
      resetMenu(nav);
      return;
    }
    // scroll just enough to show the pills when the bar is low in the window
    load().then(() => nav.scrollIntoView({ block: 'nearest' }));
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  // a suggestion pill (on a last-level page) puts its text in this row's search field
  nav.addEventListener('conversation-canvas:suggestion', (event) => {
    const input = row.querySelector('.conversation-canvas-input');
    setOpen(false);
    input.value = event.detail.text;
    // tells the other search bars (canvas-controller.js), as typing would
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
  // on the document, so Escape works even when the focus is not in the row (e.g. Safari)
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    setOpen(false);
    toggle.focus();
  });
  // composedPath() is the click's path when it happened: a menu pill that was replaced by
  // the click (going into a page) still counts as inside the row
  document.addEventListener('click', (event) => {
    const outside = !event.composedPath().includes(row);
    if (toggle.getAttribute('aria-expanded') === 'true' && outside) setOpen(false);
  });
  // the page is blurred while the menu is open, so the focus must not move onto it
  row.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !row.contains(event.relatedTarget)) setOpen(false);
  });

  // decorative: the page behind the open menu, lightened and blurred (block CSS)
  const backdrop = document.createElement('div');
  backdrop.className = 'conversation-canvas-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.addEventListener('click', () => setOpen(false));

  if (loadNow) load();
  return { backdrop, toggle, nav };
}

/**
 * The search bar row (Figma "Navigation"): the menu backdrop, the bar (menu button and
 * search form) and, below the bar, the site menu. The order is also the keyboard order.
 * @param {Object<string, HTMLElement>} fields
 * @param {Object} options
 * @param {string} options.id A unique id prefix
 * @param {boolean} [options.loadMenuNow] Load the site menu at once (Primary)
 * @returns {HTMLDivElement}
 */
function buildRow(fields, { id, loadMenuNow = false }) {
  const row = document.createElement('div');
  row.className = 'conversation-canvas-row';
  const { backdrop, toggle, nav } = buildMenu(row, fields, id, loadMenuNow);
  const bar = document.createElement('div');
  bar.className = 'conversation-canvas-bar';
  bar.append(toggle, buildSearch(fields, `${id}-question`));
  row.append(backdrop, bar, nav);
  return row;
}

/**
 * One quick action: a pill, a button, an icon button or a text link.
 * @param {HTMLElement} item A Conversation Canvas Button row
 * @param {boolean} pills True when the quick actions show as pills
 * @returns {HTMLLIElement|null} null when the item has no safe link yet
 */
function buildAction(item, pills) {
  const source = item.querySelector('a[href]');
  const href = source?.getAttribute('href');
  if (!source || !isSafeUrl(href)) return null;

  const values = [...item.children]
    .filter((cell) => !cell.contains(source))
    .map((cell) => textOf(cell).toLowerCase());
  const formatting = (source.closest('strong') && 'strong') || (source.closest('em') && 'em') || '';
  const { view, type, icon } = actionStyle(values, formatting);

  const text = source.textContent.trim();
  const link = document.createElement('a');
  link.href = href;
  if (source.title && source.title !== text) link.title = source.title;
  moveInstrumentation(source, link);

  if (pills) {
    link.className = 'conversation-canvas-pill';
    link.textContent = text;
  } else if (view === 'link') {
    link.className = 'conversation-canvas-link';
    link.textContent = text;
  } else if (view === 'icon') {
    // only the icon shows; the text still names the link for screen readers
    link.className = `button ${type} conversation-canvas-icon-button`;
    const name = document.createElement('span');
    name.className = 'visually-hidden';
    name.textContent = text;
    link.append(createIcon(icon), name);
  } else {
    link.className = `button ${type}`;
    link.textContent = text;
  }

  const li = document.createElement('li');
  moveInstrumentation(item, li);
  li.append(link);
  return li;
}

/**
 * In Universal Editor, a button item without a link yet: a hint authors can select.
 * @param {HTMLElement} item
 * @returns {HTMLLIElement}
 */
function buildEditorHint(item) {
  const li = document.createElement('li');
  li.className = 'conversation-canvas-editor-hint';
  li.textContent = LABELS.editorHint;
  moveInstrumentation(item, li);
  return li;
}

/**
 * The quick actions list (at most MAX_ACTIONS). Auto shows pills on a page and buttons in
 * the header and footer.
 * @param {HTMLElement} block
 * @param {HTMLElement[]} items Conversation Canvas Button rows
 * @returns {HTMLUListElement|null}
 */
function buildActions(block, items) {
  const pills = block.classList.contains('action-pills')
    || (!block.classList.contains('action-buttons') && !!block.closest('main'));
  const actions = items
    .map((item) => {
      const action = buildAction(item, pills);
      if (action) return action;
      return item.dataset.aueResource ? buildEditorHint(item) : null;
    })
    .filter(Boolean)
    .slice(0, MAX_ACTIONS);
  if (!actions.length) return null;

  const list = document.createElement('ul');
  list.className = 'conversation-canvas-actions';
  list.setAttribute('aria-label', LABELS.quickActions);
  list.append(...actions);
  return list;
}

/* ------------------------------------------------------------------ styles */

/**
 * True when the block takes part in the floating journey: not on AEM author, not hidden
 * by Hide block, and not on a page with "Hide Conversation Canvas".
 * @param {HTMLElement} block
 */
function joinsJourney(block) {
  const hiddenOnPage = ['true', 'yes'].includes(getMetadata('hide-canvas').toLowerCase());
  return !isEditor() && !hiddenOnPage
    && !block.classList.contains('hide-block') && !block.classList.contains('hideblock');
}

/**
 * Default and Secondary: background, intro, search bar row (in its slot), the Secondary
 * suggestions list, and the quick actions.
 * @param {HTMLElement} block
 * @param {Object<string, HTMLElement>} fields
 * @param {HTMLElement[]} items
 */
function decoratePanel(block, fields, items) {
  const id = nextId();
  const row = buildRow(fields, { id });
  // the slot keeps the row's place in the page while the row floats
  const slot = document.createElement('div');
  slot.className = 'conversation-canvas-slot';
  slot.append(row);

  const parts = [buildBackground(fields), buildIntro(fields), slot];
  if (block.classList.contains(STYLES.SECONDARY)) {
    const filters = document.createElement('ul');
    filters.className = 'conversation-canvas-filters';
    filters.setAttribute('aria-label', LABELS.suggestions);
    filters.hidden = true;
    parts.push(filters);
  }
  parts.push(buildActions(block, items));
  block.replaceChildren(...parts.filter(Boolean));

  if (joinsJourney(block)) {
    registerCanvas({
      block, row, slot, primary: false, floats: !block.classList.contains('nofloat'),
    });
  }
}

/**
 * Primary (sticky): only the dock, fixed at the bottom of the window. Intro, background,
 * suggestions and buttons are not shown.
 * @param {HTMLElement} block
 * @param {Object<string, HTMLElement>} fields
 */
function decoratePrimary(block, fields) {
  if (textOf(fields.bgstyle).toLowerCase() === 'dark') {
    block.classList.add('conversation-canvas-bg-dark');
  }
  // the dock spans the window (it holds the fade); the row inside it is centred
  const dock = document.createElement('div');
  dock.className = 'conversation-canvas-dock';
  dock.append(buildRow(fields, { id: nextId(), loadMenuNow: true }));
  block.replaceChildren(dock);

  if (joinsJourney(block)) {
    registerCanvas({
      block, row: dock, slot: null, primary: true, floats: true,
    });
  }
}

/**
 * Fills the suggestions list of a Secondary Canvas, e.g. from a personalisation script.
 * A tag with a link opens it; a tag without one puts its text in the search field.
 * An empty list hides the suggestions again.
 * @param {HTMLElement} block A decorated Secondary Conversation Canvas
 * @param {Array<string|{ label: string, href?: string }>} tags
 */
export function setConversationCanvasFilters(block, tags = []) {
  const list = block?.querySelector('.conversation-canvas-filters');
  if (!list) return;
  const input = block.querySelector('.conversation-canvas-input');
  const items = tags.map((tag) => {
    const label = typeof tag === 'string' ? tag : String(tag?.label || '');
    const href = typeof tag === 'string' ? '' : String(tag?.href || '');
    if (!label.trim()) return null;

    let control;
    if (href && isSafeUrl(href)) {
      control = document.createElement('a');
      control.href = href;
    } else {
      control = document.createElement('button');
      control.type = 'button';
      control.addEventListener('click', () => {
        input.value = label;
        // tells the other search bars (canvas-controller.js), as typing would
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      });
    }
    control.className = 'conversation-canvas-pill';
    control.textContent = label;
    const li = document.createElement('li');
    li.append(control);
    return li;
  }).filter(Boolean);
  list.replaceChildren(...items);
  list.hidden = !items.length;
}

/**
 * Decorates the Conversation Canvas block.
 * @param {HTMLElement} block
 */
export default function decorate(block) {
  const { fields, items } = readRows(block);
  if (block.classList.contains(STYLES.PRIMARY)) decoratePrimary(block, fields);
  else decoratePanel(block, fields, items);
}
