/*
 * The site menu of a Conversation Canvas: one row of pills under the search bar, built from
 * the site's query index (/query-index.json) down to the authored Menu depth.
 *
 * Which row shows depends on the current page (openingView in canvas-config.js):
 * - the main row: the round Home pill, then the main pages as plain links (no chevrons);
 * - any other row: a round Back pill, then the pages of one level. A page with sub-pages is
 *   a pill with a chevron: hovering the pill, or clicking the chevron, opens a panel above
 *   the row with links to its sub-pages;
 * - on a last-level page: Back, then suggestion pills that fill the search field.
 * Back goes up one level at a time (previousView in canvas-config.js).
 *
 *   <nav class="conversation-canvas-nav" aria-label="Site menu">
 *     <ul class="conversation-canvas-nav-list" aria-label="What we do: sub-pages">
 *       <li><button class="conversation-canvas-pill conversation-canvas-nav-round
 *                          conversation-canvas-nav-back" aria-label="Back to the main menu">
 *       <li>
 *         <div class="conversation-canvas-pill conversation-canvas-nav-group">
 *           <a class="conversation-canvas-nav-group-link" href="…">Industries</a>
 *           <button class="conversation-canvas-nav-chevron" aria-expanded="false"
 *                   aria-controls="…-panel-1" aria-label="Industries: sub-pages">
 *         </div>
 *         <div class="conversation-canvas-nav-panel" id="…-panel-1" hidden>
 *           <ul aria-label="Industries: sub-pages">
 *             <li><a class="conversation-canvas-nav-panel-link" href="…">Banking →</a></li>
 *       <li><a class="conversation-canvas-pill" href="…">Customers</a></li>
 */
import {
  LABELS, MENU_SUGGESTIONS, buildMenuTree, defaultMenuRoot, openingView, pageLink, previousView,
  toSitePath,
} from './canvas-config.js';
import { createIcon } from './canvas-search.js';

const QUERY_INDEX = '/query-index.json';
const PAGE_SIZE = 500;

/**
 * A panel opened by hovering closes this long after the pointer leaves its pill, so the
 * visitor has time to move onto the panel (WCAG 1.4.13 Content on Hover).
 */
const HOVER_CLOSE_DELAY = 400;

/** From this many sub-pages on, a panel lists them in two columns. */
const PANEL_COLUMNS_FROM = 7;

let queryIndex;

/**
 * The state of each filled menu:
 * - pages: the menu tree; home: the Home page ({ path }), or null when it isn't in the index;
 * - currentPath: the published path of the current page;
 * - opening: the view the menu opens with; view: the view on screen (see canvas-config.js);
 * - panel: the open panel, { item, pinned } (pinned: opened by a click, not by hovering);
 * - closeTimer: the pending close of a hovered panel.
 */
const menus = new WeakMap();

/**
 * Every row of the query index, loaded once per page (the index is paged by `offset`).
 * Resolves with [] when the index can't be loaded, e.g. on AEM author.
 * @returns {Promise<Array<{ path: string, title?: string }>>}
 */
function fetchQueryIndex() {
  if (!queryIndex) {
    queryIndex = (async () => {
      const rows = [];
      try {
        let total = Infinity;
        while (rows.length < total) {
          // each page of the index starts where the previous one ended
          // eslint-disable-next-line no-await-in-loop
          const response = await fetch(`${QUERY_INDEX}?offset=${rows.length}&limit=${PAGE_SIZE}`);
          if (!response.ok) break;
          // eslint-disable-next-line no-await-in-loop
          const { data = [], total: count } = await response.json();
          if (!data.length) break;
          rows.push(...data);
          total = Number(count) || rows.length;
        }
      } catch {
        // no index: the menu shows its empty message
      }
      return rows;
    })();
  }
  return queryIndex;
}

/** True when the page or one of its sub-pages is the current page. */
function containsPath(page, path) {
  return page.path === path || page.children.some((child) => containsPath(child, path));
}

/** A list item holding the given elements. */
function listItem(...content) {
  const item = document.createElement('li');
  item.append(...content);
  return item;
}

/**
 * A link to a menu page. The current page gets aria-current="page"; a page that holds it
 * gets aria-current="true".
 * @param {{ path: string, title: string, children: Array }} page
 * @param {string} className
 * @param {string} currentPath
 * @returns {HTMLAnchorElement}
 */
function menuLink(page, className, currentPath) {
  const link = document.createElement('a');
  link.className = className;
  link.href = pageLink(page.path, window.location.pathname);
  link.textContent = page.title;
  if (page.path === currentPath) link.setAttribute('aria-current', 'page');
  else if (containsPath(page, currentPath)) link.setAttribute('aria-current', 'true');
  return link;
}

/**
 * The round Home pill of the main row: an icon only, named "Home" for screen readers.
 * @param {{ path: string }} home
 * @param {string} currentPath
 * @returns {HTMLAnchorElement}
 */
function homePill(home, currentPath) {
  const link = document.createElement('a');
  link.className = 'conversation-canvas-pill conversation-canvas-nav-round';
  link.href = pageLink(home.path, window.location.pathname);
  link.setAttribute('aria-label', LABELS.home);
  if (home.path === currentPath) link.setAttribute('aria-current', 'page');
  link.append(createIcon('home'));
  return link;
}

/**
 * The round Back pill, named after the row it goes back to. Clicks: see createMenu().
 * @param {{ owner: Array }} view The view on screen
 * @returns {HTMLButtonElement}
 */
function backPill(view) {
  const target = previousView(view).owner.at(-1);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-canvas-pill conversation-canvas-nav-round conversation-canvas-nav-back';
  button.setAttribute('aria-label', target ? LABELS.backTo(target.title) : LABELS.backToMain);
  button.append(createIcon('arrow-left'));
  return button;
}

/**
 * The panel of a page with sub-pages: links to them, each with an arrow, in two columns
 * from PANEL_COLUMNS_FROM links on. Hidden until its pill is hovered or its chevron clicked.
 * @param {{ title: string, children: Array }} page
 * @param {string} id
 * @param {string} currentPath
 * @returns {HTMLDivElement}
 */
function subPagesPanel(page, id, currentPath) {
  const panel = document.createElement('div');
  panel.className = 'conversation-canvas-nav-panel';
  panel.id = id;
  panel.hidden = true;

  const list = document.createElement('ul');
  list.setAttribute('aria-label', LABELS.subPages(page.title));
  if (page.children.length >= PANEL_COLUMNS_FROM) {
    // filled column by column: the first half of the pages on the left
    list.classList.add('conversation-canvas-nav-panel-columns');
    list.style.setProperty('--conversation-canvas-panel-rows', Math.ceil(page.children.length / 2));
  }
  list.append(...page.children.map((child) => {
    const link = menuLink(child, 'conversation-canvas-nav-panel-link', currentPath);
    link.append(createIcon('arrow-right'));
    return listItem(link);
  }));
  panel.append(list);
  return panel;
}

/**
 * A page with sub-pages, below the main row: a pill with the page link and a chevron button,
 * then the panel of its sub-pages. Hovering and clicks: see watchHover() and createMenu().
 * @param {{ title: string, children: Array }} page
 * @param {string} panelId
 * @param {string} currentPath
 * @returns {HTMLLIElement}
 */
function groupItem(page, panelId, currentPath) {
  const chevron = document.createElement('button');
  chevron.type = 'button';
  chevron.className = 'conversation-canvas-nav-chevron';
  chevron.setAttribute('aria-label', LABELS.subPages(page.title));
  chevron.setAttribute('aria-expanded', 'false');
  chevron.setAttribute('aria-controls', panelId);
  chevron.append(createIcon('chevron-down'));

  // the pill holds two controls (a link and a button), so it is a box, not a link
  const pill = document.createElement('div');
  pill.className = 'conversation-canvas-pill conversation-canvas-nav-group';
  pill.append(menuLink(page, 'conversation-canvas-nav-group-link', currentPath), chevron);
  return listItem(pill, subPagesPanel(page, panelId, currentPath));
}

/**
 * A suggestion pill, shown in quotes. A click puts the text in the search field
 * (the conversation-canvas:suggestion event, handled by conversation-canvas.js).
 * @param {string} text
 * @returns {HTMLButtonElement}
 */
function suggestionPill(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-canvas-pill conversation-canvas-nav-suggestion';
  button.dataset.suggestion = text;
  button.textContent = `"${text}"`;
  return button;
}

/**
 * Shows or hides the panel of one item and marks its pill and chevron.
 * @param {HTMLLIElement} item
 * @param {boolean} shown
 */
function showPanel(item, shown) {
  item.querySelector('.conversation-canvas-nav-panel').hidden = !shown;
  item.querySelector('.conversation-canvas-nav-group').classList.toggle('conversation-canvas-nav-open', shown);
  item.querySelector('.conversation-canvas-nav-chevron').setAttribute('aria-expanded', String(shown));
}

/**
 * Opens the panel of an item (closing any other one), or closes the open panel (item null).
 * @param {HTMLElement} nav
 * @param {HTMLLIElement|null} item
 * @param {boolean} [pinned] Opened by a click: it stays open when the pointer leaves
 */
function setPanel(nav, item, pinned = false) {
  const menu = menus.get(nav);
  clearTimeout(menu.closeTimer);
  if (menu.panel && menu.panel.item !== item) showPanel(menu.panel.item, false);
  menu.panel = item ? { item, pinned } : null;
  if (item) showPanel(item, true);
}

/**
 * Opens an item's panel while the mouse is on its pill or panel, and closes it a moment
 * after the mouse leaves (unless a click pinned it). Leaving with the keyboard closes it too.
 * Touch and pen don't hover: they use the chevron.
 * @param {HTMLElement} nav
 * @param {HTMLLIElement} item
 */
function watchHover(nav, item) {
  item.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    const open = menus.get(nav).panel;
    setPanel(nav, item, open?.item === item && open.pinned);
  });
  item.addEventListener('pointerleave', (event) => {
    const menu = menus.get(nav);
    if (event.pointerType !== 'mouse' || menu.panel?.item !== item || menu.panel.pinned) return;
    menu.closeTimer = setTimeout(() => setPanel(nav, null), HOVER_CLOSE_DELAY);
  });
  item.addEventListener('focusout', (event) => {
    if (!item.contains(event.relatedTarget) && menus.get(nav).panel?.item === item) {
      setPanel(nav, null);
    }
  });
}

/**
 * Draws a view on screen: the main row, the pages of one level, or the suggestions.
 * @param {HTMLElement} nav
 * @param {{ owner: Array, suggestions: boolean }} view
 */
function showView(nav, view) {
  const menu = menus.get(nav);
  setPanel(nav, null);
  menu.view = view;
  const { pages, home, currentPath } = menu;
  const owner = view.owner.at(-1); // the page whose sub-pages the row lists
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-nav-list';

  if (view.suggestions) {
    list.setAttribute('aria-label', LABELS.suggestions);
    const suggestions = MENU_SUGGESTIONS.map((text) => listItem(suggestionPill(text)));
    list.append(listItem(backPill(view)), ...suggestions);
  } else if (!owner) {
    // the main row: plain links, no chevrons
    if (home) list.append(listItem(homePill(home, currentPath)));
    list.append(...pages.map((page) => listItem(menuLink(page, 'conversation-canvas-pill', currentPath))));
  } else {
    list.setAttribute('aria-label', LABELS.subPages(owner.title));
    list.append(listItem(backPill(view)), ...owner.children.map((page, index) => {
      if (!page.children.length) return listItem(menuLink(page, 'conversation-canvas-pill', currentPath));
      const item = groupItem(page, `${nav.id}-panel-${index + 1}`, currentPath);
      watchHover(nav, item);
      return item;
    }));
  }
  nav.replaceChildren(list);
}

/**
 * Goes back one level, and puts the focus on the first pill of the new row (Home or Back,
 * or the first page when the main row has no Home pill), so keyboard users keep their place.
 * @param {HTMLElement} nav
 */
function goBack(nav) {
  showView(nav, previousView(menus.get(nav).view));
  nav.querySelector('a[href], button')?.focus();
}

/**
 * Shows the row the menu opens with again (when the menu closes). Does nothing before the
 * menu is filled.
 * @param {HTMLElement} nav
 */
export function resetMenu(nav) {
  const menu = menus.get(nav);
  if (menu && menu.view !== menu.opening) showView(nav, menu.opening);
  else if (menu) setPanel(nav, null);
}

/**
 * Fills a menu with the pages under the root. Shows a short message when there are none.
 * @param {HTMLElement} nav The (empty) menu
 * @param {Object} options
 * @param {string} options.root The authored Menu root path ('' = the default root)
 * @param {number} options.depth Menu depth
 * @returns {Promise<void>}
 */
export async function fillMenu(nav, { root, depth }) {
  const rows = await fetchQueryIndex();
  const currentPath = toSitePath(window.location.pathname);
  const paths = rows.map((row) => row.path);
  const menuRoot = toSitePath(root) || defaultMenuRoot(paths, currentPath);
  const pages = buildMenuTree(rows, menuRoot, depth);

  if (!pages.length) {
    const empty = document.createElement('p');
    empty.className = 'conversation-canvas-nav-empty';
    empty.textContent = LABELS.menuEmpty;
    nav.replaceChildren(empty);
    return;
  }
  const opening = openingView(pages, currentPath);
  menus.set(nav, {
    pages,
    home: paths.includes(menuRoot) ? { path: menuRoot } : null,
    currentPath,
    opening,
    view: null,
    panel: null,
    closeTimer: 0,
  });
  showView(nav, opening);
}

/**
 * An empty site menu, filled by fillMenu(). One click listener serves every control:
 * a chevron opens or closes its panel, Back goes back one level, a suggestion is sent to the
 * search bar. Escape closes an open panel first (the menu itself stays open).
 * @param {string} id A unique id for the menu
 * @returns {HTMLElement}
 */
export function createMenu(id) {
  const nav = document.createElement('nav');
  nav.className = 'conversation-canvas-nav';
  nav.id = id;
  nav.setAttribute('aria-label', LABELS.menuName);

  nav.addEventListener('click', (event) => {
    const chevron = event.target.closest('.conversation-canvas-nav-chevron');
    const suggestion = event.target.closest('.conversation-canvas-nav-suggestion');
    if (chevron) {
      const item = chevron.closest('li');
      const open = menus.get(nav).panel;
      // a click pins a hovered panel open; a second click closes it
      if (open?.item === item && open.pinned) setPanel(nav, null);
      else setPanel(nav, item, true);
    } else if (event.target.closest('.conversation-canvas-nav-back')) {
      goBack(nav);
    } else if (suggestion) {
      nav.dispatchEvent(new CustomEvent('conversation-canvas:suggestion', {
        detail: { text: suggestion.dataset.suggestion },
      }));
    }
  });

  nav.addEventListener('keydown', (event) => {
    const open = menus.get(nav)?.panel;
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation(); // the menu itself stays open
    setPanel(nav, null);
    open.item.querySelector('.conversation-canvas-nav-chevron').focus();
  });
  return nav;
}
