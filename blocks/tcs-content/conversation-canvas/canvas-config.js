/*
 * Conversation Canvas: settings, texts and the rules that need no page (pure functions).
 * Kept apart from the DOM code so they can be unit tested in Node
 * (test/blocks/tcs-content/conversation-canvas/canvas-config.test.mjs).
 */

/** The Canvas Styles (block classes). Default has no class. */
export const STYLES = Object.freeze({ PRIMARY: 'primary', SECONDARY: 'secondary' });

/** The most quick actions shown below the search bar. */
export const MAX_ACTIONS = 5;

/**
 * Menu depth: the field's default and the allowed range. The menu works for any depth; the
 * maximum only catches typing mistakes (e.g. 100).
 */
export const MENU_DEPTH = Object.freeze({ DEFAULT: 1, MIN: 1, MAX: 10 });

/** Values of the Conversation Canvas Button fields. */
export const BUTTON_VIEWS = ['button', 'icon', 'link'];
export const BUTTON_TYPES = ['primary', 'secondary', 'tertiary'];
export const BUTTON_ICONS = ['arrow-right', 'chevron-right', 'chevron-down', 'search'];

/** Texts for screen readers and messages. Authors can change some in the dialog. */
export const LABELS = Object.freeze({
  searchButton: 'Submit',
  voiceButton: 'Search by voice',
  voiceListening: 'Listening… speak now.',
  voiceFailed: 'Voice search didn’t work. Please type your question.',
  emptyQuestion: 'Please type a question first.',
  searchUnavailable: 'Search isn’t available yet.',
  menuOpen: 'Open the site menu',
  menuClose: 'Close the site menu',
  menuName: 'Site menu',
  menuEmpty: 'No pages found.',
  suggestions: 'Suggestions',
  quickActions: 'Quick actions',
  editorHint: 'Add a link to this button',
  home: 'Home',
  subPages: (title) => `${title}: sub-pages`, // the chevron button and its panel
  backToMain: 'Back to the main menu',
  backTo: (title) => `Back to ${title}`,
});

/**
 * The suggestions the menu shows on a last-level page (a page without sub-pages below the
 * main row). A click puts the suggestion in the search field (Canvas specification).
 */
export const MENU_SUGGESTIONS = Object.freeze(['Key Capabilities', 'Case Studies', 'Pricing & Contact']);

/**
 * The prompts that slide in the empty search field when the author hasn't set "Search bar
 * prompts" (Canvas specification, prompts 1 to 5).
 */
export const DEFAULT_PROMPTS = Object.freeze([
  'Ask us about transformational AI',
  'Ask us about our services',
  'Ask for a session with our experts',
  'Ask us how we can help your business',
  'Ask us a question',
]);

/**
 * The prompts of a search bar, in the order they are shown:
 * - the water mark first (it also names the field for screen readers);
 * - then the authored "Search bar prompts", or the DEFAULT_PROMPTS when there are none;
 * - empty texts and repeats are left out (extra spaces don't make a prompt different).
 * @param {string} waterMark "Search bar water mark" ('' when not set)
 * @param {string[]} authored "Search bar prompts" ([] when not set)
 * @returns {string[]} At least one prompt
 */
export function promptList(waterMark, authored) {
  const others = authored.length ? authored : DEFAULT_PROMPTS;
  // spaces are tidied first, so "transformational  AI" repeats "transformational AI"
  const prompts = [waterMark, ...others]
    .map((prompt) => prompt.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return [...new Set(prompts)];
}

/** The site folder at the start of an AEM author page path: `/content/<site>` (not the DAM). */
const AUTHOR_SITE_FOLDER = /^\/content\/(?!dam\/)[^/]+(?=\/|$)/;

/**
 * The Menu depth field as a whole number from 1 to MENU_DEPTH.MAX (1 when empty or not a
 * number).
 * @param {string|number} value
 * @returns {number}
 */
export function parseMenuDepth(value) {
  const depth = Number.parseInt(value, 10);
  if (Number.isNaN(depth)) return MENU_DEPTH.DEFAULT;
  return Math.min(MENU_DEPTH.MAX, Math.max(MENU_DEPTH.MIN, depth));
}

/**
 * The published path of a page. On AEM author (Universal Editor) page paths start with the
 * site folder and end with `.html`: `/content/tcs-eds/us/en/home.html` becomes `/us/en/home`.
 * @param {string} path A page path from the address bar or an authored link
 * @returns {string} The published path, or '' for an empty path
 */
export function toSitePath(path) {
  const value = String(path || '').trim();
  if (!value) return '';
  const withoutSiteFolder = value.replace(AUTHOR_SITE_FOLDER, '');
  return withoutSiteFolder.replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/';
}

/**
 * A link to a published page that works where the visitor is. On AEM author (the current
 * page is below `/content/<site>` and ends with `.html`) it is the author page;
 * on the published site it is the path itself.
 * @param {string} path A published page path, e.g. `/us/en/careers`
 * @param {string} currentPath The path of the current page (window.location.pathname)
 * @returns {string}
 */
export function pageLink(path, currentPath) {
  const current = String(currentPath || '');
  const siteFolder = current.endsWith('.html') && AUTHOR_SITE_FOLDER.exec(current)?.[0];
  if (!siteFolder || !path.startsWith('/')) return path;
  return path === '/' ? `${siteFolder}.html` : `${siteFolder}${path}.html`;
}

/**
 * The direct sub-pages of a path, from a list of page paths.
 * @param {string[]} paths Published page paths
 * @param {string} parent A published path
 * @returns {string[]}
 */
function childrenOf(paths, parent) {
  const prefix = parent === '/' ? '/' : `${parent}/`;
  return paths.filter((path) => path.startsWith(prefix)
    && path !== parent
    && !path.slice(prefix.length).includes('/'));
}

/**
 * The page the menu lists when Menu root path is empty: start at the top folder of the
 * current page and step down while a level has only one page (e.g. /us → /us/en →
 * /us/en/home), so the menu starts at the first level with a choice.
 * @param {string[]} paths Published page paths of the site
 * @param {string} currentPath The published path of the current page
 * @returns {string}
 */
export function defaultMenuRoot(paths, currentPath) {
  const [topFolder] = String(currentPath || '').split('/').filter(Boolean);
  let root = topFolder ? `/${topFolder}` : '/';
  let children = childrenOf(paths, root);
  while (children.length === 1) {
    [root] = children;
    children = childrenOf(paths, root);
  }
  return root;
}

/**
 * A page's menu title: the index title, else its last path segment written out
 * ("what-we-do" → "What we do").
 * @param {{ path: string, title?: string }} page
 * @returns {string}
 */
export function menuTitle({ path, title }) {
  const text = String(title || '').trim();
  if (text) return text;
  const words = path.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') || '';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The order of the menu pills (a TCS requirement), for the main row (level 1) and the row
 * below it (level 2). Each entry is one place in the row and lists the names a page can have
 * there: the last part of its path, or its title written the same way ("News & Events" →
 * "news-and-events"). Pages that aren't listed come after these, in alphabetical order, and
 * so do the pages of deeper levels (e.g. the industries in a panel).
 */
export const MENU_ORDER = Object.freeze({
  1: [
    ['what-we-do'],
    ['who-we-are'],
    ['insights'],
    ['careers'],
    ['news-and-events', 'news-events', 'events'],
    ['investors'],
  ],
  2: [
    ['industries'],
    ['services'],
    ['customers'],
    ['partnerships'],
    ['research-and-innovation', 'research-innovation'],
    ['products', 'products-and-platforms'],
  ],
});

/**
 * A text written as a page name: lower case, "&" as "and", other signs as dashes
 * ("Who We Are" → "who-we-are", "News & Events" → "news-and-events").
 * @param {string} text
 * @returns {string}
 */
function asPageName(text) {
  return String(text || '').toLowerCase().replace(/&/g, ' and ').trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * The place of a page in the MENU_ORDER list of its level, or Infinity when it isn't listed.
 * @param {{ path: string, title: string }} page
 * @param {number} level 1 for the main row, 2 for the row below it, …
 * @returns {number}
 */
export function menuPlace({ path, title }, level) {
  const order = MENU_ORDER[level] || [];
  const names = [path.split('/').filter(Boolean).pop(), asPageName(title)];
  const place = order.findIndex((entry) => names.some((name) => entry.includes(name)));
  return place === -1 ? Infinity : place;
}

/**
 * The pages of one level in menu order: the listed ones first (MENU_ORDER), then the others
 * alphabetically by title.
 * @param {Array<{ path: string, title: string }>} pages
 * @param {number} level
 * @returns {Array} A new, sorted array
 */
function inMenuOrder(pages, level) {
  return [...pages].sort((a, b) => {
    const placeA = menuPlace(a, level);
    const placeB = menuPlace(b, level);
    if (placeA !== placeB) return placeA < placeB ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

/**
 * The menu tree: the sub-pages of the root, each with its own sub-pages, down to `depth`
 * levels, each level in menu order (inMenuOrder). Pages the index marks as `noindex` and the
 * header/footer fragment pages are left out.
 * @param {Array<{ path: string, title?: string, robots?: string }>} rows Query index rows
 * @param {string} root Published path of the root page
 * @param {number} depth Levels to list (1 to MENU_DEPTH.MAX)
 * @returns {Array<{ path: string, title: string, children: Array }>}
 */
export function buildMenuTree(rows, root, depth) {
  const pages = rows.filter((row) => typeof row.path === 'string'
    && !String(row.robots || '').includes('noindex')
    && !row.path.startsWith('/references/'));
  const paths = pages.map((page) => page.path);
  const byPath = new Map(pages.map((page) => [page.path, page]));

  const branch = (parent, level) => inMenuOrder(childrenOf(paths, parent).map((path) => ({
    path,
    title: menuTitle(byPath.get(path)),
    children: level < depth ? branch(path, level + 1) : [],
  })), level);
  return branch(root, 1);
}

/*
 * Which row of pills the menu shows. A view is { owner, suggestions }:
 * - owner: the trail (see menuTrail) to the page whose sub-pages the row lists;
 *   [] is the main row (the root's sub-pages);
 * - suggestions: true on a last-level page: the row shows MENU_SUGGESTIONS instead.
 */

/**
 * The trail to a page: the menu pages from the main row down to the page itself, or down to
 * the deepest menu page that holds it (for a page below the Menu depth).
 * @param {Array<{ path: string, children: Array }>} pages The menu tree
 * @param {string} path A published page path
 * @returns {Array} [] when the page isn't in the menu (e.g. the home page)
 */
export function menuTrail(pages, path) {
  const trail = [];
  let row = pages;
  while (row.length) {
    const page = row.find((candidate) => path === candidate.path
      || path.startsWith(`${candidate.path}/`));
    if (!page) break;
    trail.push(page);
    row = page.children;
  }
  return trail;
}

/**
 * The row that shows a page with sub-pages, as its owner trail. A main-row page gets the row
 * of its own sub-pages. A deeper page is shown among the pages of its own level (the row of
 * its parent), where its chevron opens its sub-pages.
 * @param {Array} trail The trail to the page
 * @returns {Array}
 */
function rowFor(trail) {
  return trail.length <= 1 ? trail : trail.slice(0, -1);
}

/**
 * What the menu shows when it opens on a page:
 * - the home page, or a page outside the menu: the main row;
 * - a main-row page: the row of its sub-pages (the main row when it has none);
 * - a deeper page with sub-pages: the row of its own level;
 * - a deeper page without sub-pages (the last level): the suggestions.
 * @param {Array} pages The menu tree
 * @param {string} currentPath The published path of the current page
 * @returns {{ owner: Array, suggestions: boolean }}
 */
export function openingView(pages, currentPath) {
  const trail = menuTrail(pages, currentPath);
  const page = trail.at(-1);
  if (!page) return { owner: [], suggestions: false };
  if (page.children.length) return { owner: rowFor(trail), suggestions: false };
  if (trail.length === 1) return { owner: [], suggestions: false };
  return { owner: trail, suggestions: true };
}

/**
 * The view Back goes to: one level up, the row that shows the owner's parent.
 * @param {{ owner: Array }} view Not the main row (it has no Back)
 * @returns {{ owner: Array, suggestions: boolean }}
 */
export function previousView({ owner }) {
  return { owner: rowFor(owner.slice(0, -1)), suggestions: false };
}

/**
 * How one quick action looks, from the values of its cells (Views, Type, Icon) and the
 * link's formatting. Defaults: Button, Primary; bold = Primary, italic = Secondary.
 * @param {string[]} values The lower-case texts of the item's other cells
 * @param {'strong'|'em'|''} formatting How the authored link is formatted
 * @returns {{ view: string, type: string, icon: string }}
 */
export function actionStyle(values, formatting = '') {
  const formatted = { strong: 'primary', em: 'secondary' }[formatting];
  const view = values.find((value) => BUTTON_VIEWS.includes(value)) || 'button';
  const type = values.find((value) => BUTTON_TYPES.includes(value)) || formatted || 'primary';
  const icon = values.find((value) => BUTTON_ICONS.includes(value)) || BUTTON_ICONS[0];
  return { view, type, icon };
}
