/*
 * The site menu of a Conversation Canvas: the sub-pages of the Menu root path, read from the
 * site's query index (/query-index.json).
 *
 *   <nav class="conversation-canvas-nav" aria-label="Site menu">
 *     <ul class="conversation-canvas-nav-list">
 *       <li><a class="conversation-canvas-nav-link" href="…">Page</a></li>
 *       <li><button class="conversation-canvas-nav-link" aria-expanded="false">Page</button>
 *           <div class="conversation-canvas-subnav" hidden><ul>…sub-pages…</ul></div></li>
 *     </ul>
 *   </nav>
 *
 * A page with sub-pages is a button that opens its sub-page panel (a disclosure); the panel
 * starts with a link to the page itself, so every page stays reachable.
 */
import {
  LABELS, TWO_COLUMNS_FROM, buildMenuTree, defaultMenuRoot, pageLink, toSitePath,
} from './canvas-config.js';
import { createIcon } from './canvas-search.js';

const QUERY_INDEX = '/query-index.json';
const PAGE_SIZE = 500;

let queryIndex;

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

/**
 * One menu link. The current page is marked with aria-current="page".
 * @param {{ path: string, title: string }} page
 * @param {string} currentPath The published path of the current page
 * @param {string} [text] The link text (default: the page title)
 * @returns {HTMLAnchorElement}
 */
function menuLink(page, currentPath, text = page.title) {
  const link = document.createElement('a');
  link.className = 'conversation-canvas-nav-link';
  link.href = pageLink(page.path, window.location.pathname);
  link.textContent = text;
  if (page.path === currentPath) link.setAttribute('aria-current', 'page');
  return link;
}

/**
 * The list of a sub-page panel: the parent page first, then its sub-pages (each with its
 * own sub-pages when Menu depth is 3). Long lists show in two balanced columns.
 * @param {{ path: string, title: string, children: Array }} page
 * @param {string} currentPath
 * @returns {HTMLUListElement}
 */
function subPageList(page, currentPath) {
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-subnav-list';
  if (page.children.length >= TWO_COLUMNS_FROM) list.classList.add('two-columns');

  const overview = document.createElement('li');
  overview.append(menuLink(page, currentPath, LABELS.overview(page.title)));
  list.append(overview);

  page.children.forEach((child) => {
    const item = document.createElement('li');
    item.append(menuLink(child, currentPath));
    if (child.children.length) {
      const nested = document.createElement('ul');
      nested.className = 'conversation-canvas-subnav-nested';
      child.children.forEach((grandchild) => {
        const nestedItem = document.createElement('li');
        nestedItem.append(menuLink(grandchild, currentPath));
        nested.append(nestedItem);
      });
      item.append(nested);
    }
    list.append(item);
  });
  return list;
}

/** True when the page or one of its sub-pages is the current page. */
function containsPath(page, path) {
  return page.path === path || page.children.some((child) => containsPath(child, path));
}

/**
 * Closes every open sub-page panel of a menu.
 * @param {HTMLElement} nav
 */
export function closeSubPages(nav) {
  nav.querySelectorAll('.conversation-canvas-nav-link[aria-expanded="true"]').forEach((button) => {
    button.setAttribute('aria-expanded', 'false');
    document.getElementById(button.getAttribute('aria-controls')).hidden = true;
  });
}

/**
 * One top-level menu item: a link, or a button with its sub-page panel.
 * @param {{ path: string, title: string, children: Array }} page
 * @param {string} currentPath
 * @param {string} panelId A unique id for the sub-page panel
 * @returns {HTMLLIElement}
 */
function menuItem(page, currentPath, panelId) {
  const item = document.createElement('li');
  item.className = 'conversation-canvas-nav-item';
  if (!page.children.length) {
    item.append(menuLink(page, currentPath));
    return item;
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-canvas-nav-link';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', panelId);
  // a section that holds the current page is shown as current
  if (containsPath(page, currentPath)) button.setAttribute('aria-current', 'true');
  button.append(page.title, createIcon('chevron-down'));

  const panel = document.createElement('div');
  panel.className = 'conversation-canvas-subnav';
  panel.id = panelId;
  panel.hidden = true;
  panel.setAttribute('aria-label', LABELS.subPages(page.title));
  panel.setAttribute('role', 'group');
  panel.append(subPageList(page, currentPath));

  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    closeSubPages(item.closest('nav'));
    button.setAttribute('aria-expanded', String(!open));
    panel.hidden = open;
  });
  item.append(button, panel);
  return item;
}

/**
 * Fills a menu with the pages under the root. Shows a short message when there are none.
 * @param {HTMLElement} nav The (empty) menu
 * @param {Object} options
 * @param {string} options.root The authored Menu root path ('' = the default root)
 * @param {number} options.depth Menu depth, 1 to 3
 * @param {string} options.id A unique id prefix for the sub-page panels
 * @returns {Promise<void>}
 */
export async function fillMenu(nav, { root, depth, id }) {
  const rows = await fetchQueryIndex();
  const currentPath = toSitePath(window.location.pathname);
  const paths = rows.map((row) => row.path);
  const menuRoot = toSitePath(root) || defaultMenuRoot(paths, currentPath);
  const tree = buildMenuTree(rows, menuRoot, depth);

  if (!tree.length) {
    const empty = document.createElement('p');
    empty.className = 'conversation-canvas-nav-empty';
    empty.textContent = LABELS.menuEmpty;
    nav.replaceChildren(empty);
    return;
  }
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-nav-list';
  list.append(...tree.map((page, index) => menuItem(page, currentPath, `${id}-panel-${index + 1}`)));
  nav.replaceChildren(list);
}

/**
 * An empty site menu, filled by fillMenu(). Escape closes an open sub-page panel and puts
 * the focus back on its button.
 * @param {string} id A unique id for the menu
 * @returns {HTMLElement}
 */
export function createMenu(id) {
  const nav = document.createElement('nav');
  nav.className = 'conversation-canvas-nav';
  nav.id = id;
  nav.setAttribute('aria-label', LABELS.menuName);
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = nav.querySelector('.conversation-canvas-nav-link[aria-expanded="true"]');
    if (!open) return;
    event.stopPropagation(); // the menu itself stays open
    closeSubPages(nav);
    open.focus();
  });
  return nav;
}
