/*
 * The site menu of a Conversation Canvas (Figma TCS Design System V2, "Navigation", 11:90):
 * one row of pills under the search bar, built from the site's query index
 * (/query-index.json). The pills look like the Canvas quick-action pills.
 *
 * Main menu:
 *   <nav class="conversation-canvas-nav" aria-label="Site menu">
 *     <ul class="conversation-canvas-nav-list">
 *       <li><a class="conversation-canvas-pill conversation-canvas-nav-home"
 *              aria-label="Home">⌂</a></li>
 *       <li><a class="conversation-canvas-pill" href="…">Careers</a></li>
 *       <li><button class="conversation-canvas-pill" type="button">What we do ⌄</button></li>
 *     </ul>
 *   </nav>
 *
 * A page with sub-pages is a button with a chevron. It shows that page's own row instead
 * (Figma state "Back"): a blue Back button, a link to the page itself, then its sub-pages.
 */
import {
  LABELS, buildMenuTree, defaultMenuRoot, pageLink, toSitePath,
} from './canvas-config.js';
import { createIcon } from './canvas-search.js';

const QUERY_INDEX = '/query-index.json';
const PAGE_SIZE = 500;

let queryIndex;

/**
 * The state of each filled menu:
 * - home: the Home page ({ path, title }), or null when the root page isn't in the index;
 * - pages: the main menu pages, each { path, title, children };
 * - currentPath: the published path of the current page;
 * - trail: the pages the visitor went into, last one shown ([] = the main menu);
 * - byPath: every page with sub-pages, by path (to find the page of a clicked pill).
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

/** Wraps a pill in a list item. */
function listItem(content) {
  const item = document.createElement('li');
  item.append(content);
  return item;
}

/**
 * A menu link pill. The current page is marked with aria-current="page".
 * @param {{ path: string, title: string }} page
 * @param {string} currentPath
 * @returns {HTMLAnchorElement}
 */
function menuLink(page, currentPath) {
  const link = document.createElement('a');
  link.className = 'conversation-canvas-pill conversation-canvas-nav-link';
  link.href = pageLink(page.path, window.location.pathname);
  link.textContent = page.title;
  if (page.path === currentPath) link.setAttribute('aria-current', 'page');
  return link;
}

/**
 * The round Home pill: an icon only, named "Home" for screen readers.
 * @param {{ path: string }} home
 * @param {string} currentPath
 * @returns {HTMLAnchorElement}
 */
function homeLink(home, currentPath) {
  const link = menuLink({ ...home, title: '' }, currentPath);
  link.classList.add('conversation-canvas-nav-home');
  link.setAttribute('aria-label', LABELS.home);
  link.append(createIcon('home'));
  return link;
}

/**
 * The blue round Back button (Figma "Circle Menu", state Back). Clicks: see createMenu().
 * @param {Array} trail The pages the visitor went into
 * @returns {HTMLButtonElement}
 */
function backButton(trail) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-canvas-nav-back';
  const label = trail.length > 1 ? LABELS.backTo(trail.at(-2).title) : LABELS.backToMain;
  button.setAttribute('aria-label', label);
  button.append(createIcon('arrow-left'));
  return button;
}

/**
 * One page pill: a link, or (with sub-pages) a button with a chevron that goes into the
 * page. Clicks: see createMenu().
 * @param {{ path: string, title: string, children: Array }} page
 * @param {string} currentPath
 * @returns {HTMLAnchorElement|HTMLButtonElement}
 */
function pageItem(page, currentPath) {
  if (!page.children.length) return menuLink(page, currentPath);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-canvas-pill conversation-canvas-nav-link';
  button.dataset.path = page.path;
  // a section that holds the current page is shown as current
  if (containsPath(page, currentPath)) button.setAttribute('aria-current', 'true');

  const hint = document.createElement('span');
  hint.className = 'visually-hidden';
  hint.textContent = LABELS.subPagesHint;
  button.append(page.title, hint, createIcon('chevron-down'));
  return button;
}

/**
 * Draws the row on screen: the main menu, or the page the visitor went into.
 * @param {HTMLElement} nav
 */
function showLevel(nav) {
  const {
    home, pages, currentPath, trail,
  } = menus.get(nav);
  const parent = trail.at(-1);
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-nav-list';

  if (parent) {
    // "Back" state: Back, the page itself, then its sub-pages
    list.setAttribute('aria-label', LABELS.subPages(parent.title));
    list.append(
      listItem(backButton(trail)),
      listItem(menuLink(parent, currentPath)),
      ...parent.children.map((page) => listItem(pageItem(page, currentPath))),
    );
  } else {
    if (home) list.append(listItem(homeLink(home, currentPath)));
    list.append(...pages.map((page) => listItem(pageItem(page, currentPath))));
  }
  nav.replaceChildren(list);
}

/**
 * Goes into a page: its row replaces the one on screen, and the focus moves to Back.
 * @param {HTMLElement} nav
 * @param {string} path The path of the page
 */
function goInto(nav, path) {
  const menu = menus.get(nav);
  menu.trail.push(menu.byPath.get(path));
  showLevel(nav);
  nav.querySelector('.conversation-canvas-nav-back').focus();
}

/**
 * Goes back one row, and puts the focus on the page the visitor came out of.
 * @param {HTMLElement} nav
 */
function goBack(nav) {
  const left = menus.get(nav).trail.pop();
  showLevel(nav);
  [...nav.querySelectorAll('[data-path]')].find((pill) => pill.dataset.path === left.path)?.focus();
}

/**
 * Shows the main menu again (when the menu closes). Does nothing before the menu is filled.
 * @param {HTMLElement} nav
 */
export function showMainMenu(nav) {
  const menu = menus.get(nav);
  if (!menu?.trail.length) return;
  menu.trail = [];
  showLevel(nav);
}

/**
 * Fills a menu with the pages under the root. Shows a short message when there are none.
 * @param {HTMLElement} nav The (empty) menu
 * @param {Object} options
 * @param {string} options.root The authored Menu root path ('' = the default root)
 * @param {number} options.depth Menu depth, 1 to 3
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
  const home = paths.includes(menuRoot) ? { path: menuRoot } : null;
  const byPath = new Map();
  const remember = (page) => {
    if (!page.children.length) return;
    byPath.set(page.path, page);
    page.children.forEach(remember);
  };
  pages.forEach(remember);
  menus.set(nav, {
    home, pages, currentPath, trail: [], byPath,
  });
  showLevel(nav);
}

/**
 * An empty site menu, filled by fillMenu(). One click listener serves every pill:
 * a page with sub-pages goes into it, Back goes back. Escape inside a page's row also goes
 * back one row (the menu itself stays open).
 * @param {string} id A unique id for the menu
 * @returns {HTMLElement}
 */
export function createMenu(id) {
  const nav = document.createElement('nav');
  nav.className = 'conversation-canvas-nav';
  nav.id = id;
  nav.setAttribute('aria-label', LABELS.menuName);
  nav.addEventListener('click', (event) => {
    const section = event.target.closest('button[data-path]');
    if (section) goInto(nav, section.dataset.path);
    else if (event.target.closest('.conversation-canvas-nav-back')) goBack(nav);
  });
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menus.get(nav)?.trail.length) return;
    event.stopPropagation(); // the menu itself stays open
    goBack(nav);
  });
  return nav;
}
