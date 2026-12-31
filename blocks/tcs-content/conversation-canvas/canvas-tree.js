/*
 * The site menu of the Conversation Canvas as a tree, built from the query index rows.
 * Pure functions: canvas-nav.js renders the tree.
 *
 * Tree node: { path, name, title, level, parent, children }; the root has level 0.
 * `name` is the last part of the path (`what-we-do`), `title` the label shown in the menu.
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

/** The path one level up: `/en/what-we-do/cloud` -> `/en/what-we-do`. */
const parentPathOf = (path) => path.slice(0, path.lastIndexOf('/')) || '/';

/**
 * Sorts pages by a list of page names first (in that order), then the others by title.
 * @param {string[]} order Page names, e.g. ['industries', 'services']
 * @returns {(a: Object, b: Object) => number}
 */
function byNameOrder(order) {
  const rank = (node) => {
    const index = order.indexOf(node.name);
    return index === -1 ? order.length : index;
  };
  return (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title);
}

/**
 * Builds the menu tree of the pages below a root, down to a depth.
 *
 * - First level: when the root has any of the pages in `firstLevel`, the first level shows
 *   exactly those, in that order and with those labels (the site's main sections). A listed
 *   section is shown when it, or any page below it, is in the index. Otherwise the first
 *   level shows every page below the root, sorted by title.
 * - Second level: the pages named in `secondLevelOrder` first, in that order, then the
 *   others by title. Deeper levels: by title.
 * - A page whose parent page isn't in the tree is left out, and so are noindex pages.
 *
 * @param {Array<{ path: string, title?: string, robots?: string }>} rows Query index rows
 * @param {string} root The menu root path, e.g. `/us/en/home`
 * @param {number} depth 1 to 3 levels below the root
 * @param {Object} [options]
 * @param {Array<{ names: string[], label: string }>} [options.firstLevel] The main sections;
 *   `names` are the page names that stand for a section (e.g. `events` or `news-and-events`)
 * @param {string[]} [options.secondLevelOrder] Page names, e.g. ['industries', 'services']
 * @returns {Object} The root node
 */
export function buildMenuTree(rows, root, depth, options = {}) {
  const { firstLevel = [], secondLevelOrder = [] } = options;
  const base = normalizePath(root) === '/' ? '' : normalizePath(root);
  const tree = {
    path: base || '/', name: '', title: '', level: 0, parent: null, children: [],
  };
  const segmentsOf = (path) => path.slice(base.length).split('/').filter(Boolean);
  const levelOf = (path) => segmentsOf(path).length;
  const nodes = new Map([[tree.path, tree]]);

  const addNode = (parent, path, title) => {
    const node = {
      path, name: path.split('/').pop(), title, level: levelOf(path), parent, children: [],
    };
    parent.children.push(node);
    nodes.set(path, node);
  };

  const pages = (rows || [])
    .filter((row) => typeof row.path === 'string' && !isHidden(row))
    .map((row) => ({ ...row, path: normalizePath(row.path) }))
    .filter(({ path }) => path.startsWith(`${base}/`) && levelOf(path) <= depth);

  // 1. the main sections, when the root has any of them
  const firstNames = new Set(pages.map(({ path }) => segmentsOf(path)[0]));
  const sections = firstLevel
    .map(({ names, label }) => ({ name: names.find((name) => firstNames.has(name)), label }))
    .filter(({ name }) => name);
  sections.forEach(({ name, label }) => addNode(tree, `${base}/${name}`, label));
  const hasSections = sections.length > 0;

  // 2. the other pages, parents before their children
  pages
    .sort((a, b) => levelOf(a.path) - levelOf(b.path))
    .forEach(({ path, title }) => {
      if (nodes.has(path)) return;
      if (hasSections && levelOf(path) === 1) return; // only the main sections on level 1
      const parent = nodes.get(parentPathOf(path));
      if (parent) addNode(parent, path, menuTitle(title, path));
    });

  // 3. the order of each level (the main sections keep theirs)
  nodes.forEach((node) => {
    if (node === tree && hasSections) return;
    node.children.sort(byNameOrder(node.level === 1 ? secondLevelOrder : []));
  });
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
 * The level the menu opens on for the current page:
 * - the home page, or a page outside the tree: the main sections (the root);
 * - a page from the second level down that has sub-pages: the level it is on (its parent),
 *   so it shows marked between its siblings, its sub-pages one click away;
 * - any other page: its own level (its sub-pages, or the suggestions when it has none).
 * @param {Object} tree
 * @param {Object|null} current
 * @returns {Object} The node whose level is shown
 */
export function openingLevel(tree, current) {
  if (!current || current === tree) return tree;
  if (current.level >= 2 && current.children.length) return current.parent;
  return current;
}

/**
 * Where Back goes from a level: one level up, but never deeper than the first level
 * (from a third-level page straight back to its main section).
 * @param {Object} node The level shown now
 * @returns {Object|null} The level to show, null on the root
 */
export function backTarget(node) {
  let target = node.parent;
  while (target && target.level > 1) target = target.parent;
  return target;
}
