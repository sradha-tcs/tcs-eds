/*
 * The site navigation of a Conversation Canvas: a row of pills, one level of the site at a
 * time. Used by the site menu (Default and Secondary, desktop) and by the Primary dock.
 *
 * - The main sections (the first level) start with a Home button; any other level starts
 *   with a Back button.
 * - A second-level page with sub-pages shows a chevron: it opens a panel above the pills
 *   with those sub-pages (on hover with a mouse, on click, Escape closes it).
 * - A page without sub-pages shows suggested questions; a click puts one in the search field.
 *
 * Which pages each level shows: canvas-tree.js. The pages come from the query index.
 */
import { fetchQueryIndex, pageLink, toSitePath } from '../../../scripts/utils.js';
import {
  backTarget, buildMenuTree, findNode, isWithin, openingLevel,
} from './canvas-tree.js';
import LABELS, { label } from './canvas-labels.js';

/** The panel closes this long after the mouse leaves it (time to reach it from the pill). */
const HOVER_CLOSE_DELAY = 300;

/** From this many pages the panel shows two columns. */
const PANEL_COLUMNS_FROM = 6;

/** A link to a page, for where the visitor is (the author page while editing). */
const linkTo = (path) => pageLink(path, window.location.pathname);

/**
 * Creates one list item.
 * @param {...(Node|string)} children
 * @returns {HTMLLIElement}
 */
function item(...children) {
  const li = document.createElement('li');
  li.append(...children);
  return li;
}

/**
 * A button that shows only an icon, named for screen readers.
 * @param {string} className
 * @param {string} name
 * @returns {HTMLButtonElement}
 */
function iconButton(className, name) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', name);
  return button;
}

/**
 * A pill that links to a page; the current page and its section are marked.
 * @param {Object} node The page
 * @param {Object|null} current The current page
 * @returns {HTMLAnchorElement}
 */
function pageLinkPill(node, current) {
  const link = document.createElement('a');
  link.className = 'conversation-canvas-nav-item';
  link.href = linkTo(node.path);
  link.textContent = node.title;
  if (isWithin(current, node)) {
    link.classList.add('conversation-canvas-nav-current');
    link.setAttribute('aria-current', node === current ? 'page' : 'true');
  }
  return link;
}

/**
 * Builds the navigation.
 * @param {Object} options
 * @param {string} options.id Id of the nav element
 * @param {string} options.root The menu root path
 * @param {number} options.depth Levels below the root
 * @param {string} options.name Accessible name of the nav
 * @param {(question: string) => void} [options.onSuggestion] A suggestion was chosen
 * @returns {{ element: HTMLElement, load: () => Promise<void>, reset: () => void,
 *   close: () => void }} `close` closes the panel
 */
export default function buildNavigation({
  id, root, depth, name, onSuggestion,
}) {
  const nav = document.createElement('nav');
  nav.className = 'conversation-canvas-nav';
  nav.id = id;
  nav.setAttribute('aria-label', name);
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-nav-list';

  // the panel with the sub-pages of a pill (one at a time)
  const panel = document.createElement('div');
  panel.className = 'conversation-canvas-nav-panel';
  panel.id = `${id}-panel`;
  panel.hidden = true;
  nav.append(list, panel);

  let tree = null;
  let current = null;
  let loading = null;

  /* ---------------------------------------------------------------- the panel */

  let openGroup = null; // the list item whose panel is open
  let pinned = false; // opened by a click: stays open when the mouse leaves
  let closeTimer = 0;
  let panelListeners = null;

  const closePanel = () => {
    clearTimeout(closeTimer);
    panel.hidden = true;
    panel.replaceChildren();
    openGroup?.classList.remove('conversation-canvas-nav-open');
    openGroup?.querySelector('.conversation-canvas-nav-chevron').setAttribute('aria-expanded', 'false');
    openGroup = null;
    pinned = false;
    panelListeners?.abort();
    panelListeners = null;
  };

  const closeLater = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { if (!pinned) closePanel(); }, HOVER_CLOSE_DELAY);
  };

  /** Opens the panel of a pill; `pin` keeps it open when the mouse leaves. */
  const openPanel = (group, node, pin) => {
    clearTimeout(closeTimer);
    if (openGroup === group) {
      pinned = pinned || pin;
      return;
    }
    closePanel();
    const rows = document.createElement('ul');
    rows.setAttribute('aria-label', node.title);
    if (node.children.length > PANEL_COLUMNS_FROM) {
      rows.className = 'conversation-canvas-nav-panel-columns';
      rows.style.setProperty('--conversation-canvas-panel-rows', Math.ceil(node.children.length / 2));
    }
    node.children.forEach((child) => {
      const link = document.createElement('a');
      link.href = linkTo(child.path);
      link.textContent = child.title;
      if (child === current) link.setAttribute('aria-current', 'page');
      rows.append(item(link));
    });
    panel.append(rows);
    panel.hidden = false;
    group.classList.add('conversation-canvas-nav-open');
    group.querySelector('.conversation-canvas-nav-chevron').setAttribute('aria-expanded', 'true');
    openGroup = group;
    pinned = pin;

    // a click outside the navigation closes the panel
    panelListeners = new AbortController();
    document.addEventListener('pointerdown', (event) => {
      if (!nav.contains(event.target)) closePanel();
    }, { signal: panelListeners.signal });
  };

  // the mouse may move from the pill to the panel without closing it
  panel.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  panel.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !pinned) closeLater();
  });

  // Escape closes the panel first (and not the whole menu), focus back on its chevron
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !openGroup) return;
    event.stopPropagation();
    const chevron = openGroup.querySelector('.conversation-canvas-nav-chevron');
    closePanel();
    chevron.focus();
  });

  /**
   * A pill whose sub-pages open in the panel: the page link and a chevron button.
   * @param {Object} node
   * @returns {HTMLLIElement}
   */
  const groupPill = (node) => {
    const group = item(pageLinkPill(node, current));
    group.classList.add('conversation-canvas-nav-group');
    const chevron = iconButton('conversation-canvas-nav-chevron', label('showSubmenu', { label: node.title }));
    chevron.setAttribute('aria-expanded', 'false');
    chevron.setAttribute('aria-controls', panel.id);
    chevron.addEventListener('click', () => {
      if (openGroup === group && pinned) closePanel();
      else openPanel(group, node, true);
    });
    group.append(chevron);
    group.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') openPanel(group, node, false);
    });
    group.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && openGroup === group && !pinned) closeLater();
    });
    return group;
  };

  /* ---------------------------------------------------------------- one level */

  /** A suggested question: a click puts it in the search field. */
  const suggestionPill = (question) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'conversation-canvas-nav-item conversation-canvas-nav-suggestion';
    button.textContent = label('suggestion', { label: question });
    button.addEventListener('click', () => onSuggestion?.(question));
    return item(button);
  };

  /** Shows a level: Home or Back, then its pages (or the suggestions). */
  const render = (node, moveFocus = false) => {
    closePanel();
    nav.dataset.view = node === tree ? 'root' : 'level';
    const items = [];

    if (node === tree) {
      const home = document.createElement('a');
      home.className = 'conversation-canvas-nav-home';
      home.href = linkTo(tree.path);
      home.setAttribute('aria-label', LABELS.home);
      items.push(item(home));
    } else {
      const target = backTarget(node) || tree;
      const back = iconButton('conversation-canvas-nav-back', label('back', { label: target.title || LABELS.home }));
      back.addEventListener('click', () => render(target, true));
      items.push(item(back));
    }

    if (node === tree && !node.children.length) {
      const empty = item(LABELS.noPagesFound);
      empty.className = 'conversation-canvas-nav-empty';
      items.push(empty);
    } else if (!node.children.length) {
      items.push(...LABELS.menuSuggestions.map(suggestionPill));
    } else {
      // the main sections are plain links; deeper pages with sub-pages get a panel
      node.children.forEach((child) => {
        const hasPanel = node !== tree && child.children.length > 0;
        items.push(hasPanel ? groupPill(child) : item(pageLinkPill(child, current)));
      });
    }

    list.replaceChildren(...items);
    if (moveFocus) list.querySelector('a, button')?.focus();
  };

  /** Shows the level of the current page (each time the menu opens). */
  const reset = () => {
    if (tree) render(openingLevel(tree, current));
  };

  /** Loads the pages once; later calls wait for the same load. */
  const load = () => {
    if (!loading) {
      nav.setAttribute('aria-busy', 'true');
      loading = fetchQueryIndex().then((rows) => {
        tree = buildMenuTree(rows, root, depth, {
          firstLevel: LABELS.menuSections,
          secondLevelOrder: LABELS.menuSecondLevelOrder,
        });
        current = findNode(tree, toSitePath(window.location.pathname));
        nav.removeAttribute('aria-busy');
        reset();
      });
    }
    return loading;
  };

  return {
    element: nav, load, reset, close: closePanel,
  };
}
