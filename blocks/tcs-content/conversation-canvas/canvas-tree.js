/*
 * The site menu of the Conversation Canvas as a tree, built from the query index rows.
 * Pure functions: canvas-nav.js renders the tree.
 *
 * Tree node: { path, title, level, parent, children }; the root has level 0.
 */

/**
 * A page path without `.html` and without a trailing slash (`/` for the site root).
 * @param {string} path
 * @returns {string}
 */
export function normalizePath(path) {
  return String(path || '').replace(/\.html$/, '').replace(/\/$/, '') || '/';
}

/**
 * The menu label of a page: its title without a "| suffix", else its last path segment
 * as words with a capital first letter (`what-we-do` becomes "What we do").
 * @param {string} title
 * @param {string} path
 * @returns {string}
 */
export function menuTitle(title, path) {
  const text = String(title || '').replace(/\s*\|.*$/, '').trim();
  if (text) return text;
  const words = path.split('/').pop().replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Pages a menu must not list: robots noindex (helix-query.yaml `robots`). */
const isHidden = (row) => /noindex/i.test(String(row.robots || ''));

/**
 * Builds the menu tree of the pages below a root, down to a depth.
 * A page whose parent page isn't in the index is left out. Children are sorted by title.
 * @param {Array<{ path: string, title?: string, robots?: string }>} rows Query index rows
 * @param {string} root The menu root path, e.g. `/en`
 * @param {number} depth 1 to 3 levels below the root
 * @returns {Object} The root node
 */
export function buildMenuTree(rows, root, depth) {
  const base = normalizePath(root) === '/' ? '' : normalizePath(root);
  const tree = {
    path: base || '/', title: '', level: 0, parent: null, children: [],
  };
  const levelOf = (path) => path.slice(base.length).split('/').filter(Boolean).length;
  const nodes = new Map([[tree.path, tree]]);

  (rows || [])
    .filter((row) => typeof row.path === 'string' && !isHidden(row))
    .map((row) => ({ ...row, path: normalizePath(row.path) }))
    .filter(({ path }) => path.startsWith(`${base}/`) && levelOf(path) <= depth)
    .sort((a, b) => levelOf(a.path) - levelOf(b.path))
    .forEach(({ path, title }) => {
      const parent = nodes.get(path.slice(0, path.lastIndexOf('/')) || '/');
      if (!parent || nodes.has(path)) return;
      const node = {
        path, title: menuTitle(title, path), level: levelOf(path), parent, children: [],
      };
      parent.children.push(node);
      nodes.set(path, node);
    });

  nodes.forEach((node) => node.children.sort((a, b) => a.title.localeCompare(b.title)));
  return tree;
}

/**
 * The node of a page in the tree.
 * @param {Object} tree
 * @param {string} path
 * @returns {Object|null}
 */
export function findNode(tree, path) {
  const target = normalizePath(path);
  const stack = [tree];
  while (stack.length) {
    const node = stack.pop();
    if (node.path === target) return node;
    stack.push(...node.children);
  }
  return null;
}

/**
 * True when a node is the ancestor (or the node itself): marks the current branch.
 * @param {Object|null} node
 * @param {Object} ancestor
 * @returns {boolean}
 */
export function isWithin(node, ancestor) {
  for (let item = node; item; item = item.parent) if (item === ancestor) return true;
  return false;
}

/**
 * The level a menu opens on for the current page:
 * the root on the home page (or a page outside the tree); the page's own sub-pages for
 * a first-level page; the page and its siblings deeper down or when it has no sub-pages.
 * @param {Object} tree
 * @param {Object|null} current
 * @returns {Object} The node whose children are listed
 */
export function openingLevel(tree, current) {
  if (!current || current === tree) return tree;
  if (current.level === 1 && current.children.length) return current;
  return current.parent || tree;
}
