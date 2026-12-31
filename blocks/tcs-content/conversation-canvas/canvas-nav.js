/*
 * The site navigation of a Conversation Canvas: the pages below the menu root, one level
 * at a time. A page with sub-pages has a "Show … pages" button that opens its level;
 * Back returns to the level above. Used by the site menu (Default and Secondary, desktop)
 * and by the Primary dock. The links come from the query index (canvas-tree.js).
 */
import { fetchQueryIndex, pageLink, toSitePath } from '../../../scripts/utils.js';
import {
  buildMenuTree, findNode, isWithin, openingLevel,
} from './canvas-tree.js';
import LABELS, { label } from './canvas-labels.js';

/**
 * Creates one list item.
 * @param {...Node} children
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
 * Builds the navigation.
 * @param {Object} options
 * @param {string} options.id Id of the nav element
 * @param {string} options.root The menu root path
 * @param {number} options.depth Levels below the root
 * @param {string} options.name Accessible name of the nav
 * @returns {{ element: HTMLElement, load: () => Promise<void>, reset: () => void }}
 */
export default function buildNavigation({
  id, root, depth, name,
}) {
  const nav = document.createElement('nav');
  nav.className = 'conversation-canvas-nav';
  nav.id = id;
  nav.setAttribute('aria-label', name);
  const list = document.createElement('ul');
  list.className = 'conversation-canvas-nav-list';
  nav.append(list);

  let tree = null;
  let current = null;
  let loading = null;

  /** Lists the children of a node; focus moves to the new level when asked. */
  const render = (node, moveFocus = false) => {
    nav.dataset.view = node === tree ? 'root' : 'level';
    const items = [];
    if (node === tree) {
      const home = document.createElement('a');
      home.className = 'conversation-canvas-nav-home';
      home.href = pageLink(tree.path, window.location.pathname);
      home.setAttribute('aria-label', LABELS.home);
      items.push(item(home));
    } else {
      const parent = node.parent || tree;
      const back = iconButton('conversation-canvas-nav-back', label('back', { label: parent.title || LABELS.home }));
      back.addEventListener('click', () => render(parent, true));
      items.push(item(back));
    }
    node.children.forEach((child) => {
      const link = document.createElement('a');
      link.className = 'conversation-canvas-nav-item';
      link.href = pageLink(child.path, window.location.pathname); // the author page on AEM author
      link.textContent = child.title;
      if (child === current) link.setAttribute('aria-current', 'page');
      else if (isWithin(current, child)) link.classList.add('conversation-canvas-nav-current');
      const li = item(link);
      if (child.children.length) {
        const next = iconButton('conversation-canvas-nav-next', label('showSubmenu', { label: child.title }));
        next.addEventListener('click', () => render(child, true));
        li.append(next);
        li.classList.add('conversation-canvas-nav-group');
      }
      items.push(li);
    });
    if (!node.children.length && node === tree) {
      const empty = item(LABELS.noPagesFound);
      empty.className = 'conversation-canvas-nav-empty';
      items.push(empty);
    }
    list.replaceChildren(...items);
    if (moveFocus) list.querySelector('a, button')?.focus();
  };

  const reset = () => {
    if (tree) render(openingLevel(tree, current));
  };

  /** Loads the pages once; later calls wait for the same load. */
  const load = () => {
    if (!loading) {
      nav.setAttribute('aria-busy', 'true');
      loading = fetchQueryIndex().then((rows) => {
        tree = buildMenuTree(rows, root, depth);
        current = findNode(tree, toSitePath(window.location.pathname));
        nav.removeAttribute('aria-busy');
        reset();
      });
    }
    return loading;
  };

  return { element: nav, load, reset };
}
