/*
 * Unit tests of the Conversation Canvas menu tree
 * (blocks/tcs-content/conversation-canvas/canvas-tree.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  backTarget, buildMenuTree, findNode, isWithin, menuTitle, normalizePath, openingLevel,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-tree.js';

const ROWS = [
  { path: '/en', title: 'Home' },
  { path: '/en/what-we-do', title: 'What We Do | TCS' },
  { path: '/en/what-we-do/cloud', title: 'Cloud' },
  { path: '/en/what-we-do/ai', title: 'AI' },
  { path: '/en/what-we-do/cloud/migration', title: 'Migration' },
  { path: '/en/careers', title: 'Careers' },
  { path: '/en/about-us', title: '' },
  { path: '/en/drafts', title: 'Drafts', robots: 'noindex, nofollow' },
  { path: '/en/missing-parent/page', title: 'Orphan' },
  { path: '/de-de/was-wir-tun', title: 'Was wir tun' },
];

/* the live index of the site: page names only, no titles */
const SITE_ROWS = [
  '/us/en/home', '/us/en/home/investors', '/us/en/home/careers', '/us/en/home/what-we-do',
  '/us/en/home/events', '/us/en/home/insights', '/us/en/home/who-we-are', '/us/en/home/test-page',
  '/us/en/home/what-we-do/products', '/us/en/home/what-we-do/services',
  '/us/en/home/what-we-do/industries', '/us/en/home/what-we-do/customers',
  '/us/en/home/what-we-do/industries/banking', '/us/en/home/what-we-do/industries/retail',
].map((path) => ({ path }));

const SECTIONS = [
  { names: ['what-we-do'], label: 'What we do' },
  { names: ['who-we-are'], label: 'Who We are' },
  { names: ['insights'], label: 'Insights' },
  { names: ['careers'], label: 'Careers' },
  { names: ['news-and-events', 'events'], label: 'News & Events' },
  { names: ['investors', 'investor'], label: 'Investors' },
];

const titles = (node) => node.children.map((child) => child.title);

describe('normalizePath and menuTitle', () => {
  it('drops .html and the trailing slash; the site root stays /', () => {
    assert.equal(normalizePath('/en/careers.html'), '/en/careers');
    assert.equal(normalizePath('/en/'), '/en');
    assert.equal(normalizePath('/'), '/');
    assert.equal(normalizePath(''), '/');
  });

  it('drops a "| suffix" and falls back to the last path segment', () => {
    assert.equal(menuTitle('What We Do | TCS', '/en/what-we-do'), 'What We Do');
    assert.equal(menuTitle('', '/en/about-us'), 'About us');
    assert.equal(menuTitle(undefined, '/en/cloud'), 'Cloud');
  });
});

describe('buildMenuTree', () => {
  it('lists the pages below the root, sorted by title, down to the depth', () => {
    const tree = buildMenuTree(ROWS, '/en', 1);
    assert.equal(tree.path, '/en');
    assert.equal(tree.level, 0);
    assert.deepEqual(titles(tree), ['About us', 'Careers', 'What We Do']);
    assert.deepEqual(titles(findNode(tree, '/en/what-we-do')), []);
  });

  it('nests deeper levels under their parent', () => {
    const tree = buildMenuTree(ROWS, '/en/', 3);
    const work = findNode(tree, '/en/what-we-do');
    assert.deepEqual(titles(work), ['AI', 'Cloud']);
    assert.equal(work.level, 1);
    assert.equal(work.name, 'what-we-do');
    assert.equal(findNode(tree, '/en/what-we-do/cloud/migration').level, 3);
  });

  it('leaves out noindex pages, orphans and other locales', () => {
    const tree = buildMenuTree(ROWS, '/en', 3);
    assert.equal(findNode(tree, '/en/drafts'), null);
    assert.equal(findNode(tree, '/en/missing-parent/page'), null);
    assert.equal(findNode(tree, '/de-de/was-wir-tun'), null);
  });

  it('accepts the site root and missing rows', () => {
    const tree = buildMenuTree([{ path: '/en' }, { path: '/de-de' }], '/', 1);
    assert.deepEqual(tree.children.map((child) => child.path), ['/de-de', '/en']);
    assert.deepEqual(buildMenuTree(undefined, '/en', 1).children, []);
  });

  it('shows only the main sections on the first level, in their order and with their labels', () => {
    const tree = buildMenuTree(SITE_ROWS, '/us/en/home', 3, { firstLevel: SECTIONS });
    assert.deepEqual(titles(tree), [
      'What we do', 'Who We are', 'Insights', 'Careers', 'News & Events', 'Investors',
    ]);
    assert.equal(findNode(tree, '/us/en/home/test-page'), null);
    assert.equal(findNode(tree, '/us/en/home/events').title, 'News & Events');
  });

  it('shows a main section that only has pages below it', () => {
    const rows = [{ path: '/en/insights/ai-report' }];
    const tree = buildMenuTree(rows, '/en', 2, { firstLevel: SECTIONS });
    assert.deepEqual(titles(tree), ['Insights']);
    assert.deepEqual(titles(findNode(tree, '/en/insights')), ['Ai report']);
  });

  it('orders the second level by page name first, then by title', () => {
    const tree = buildMenuTree(SITE_ROWS, '/us/en/home', 3, {
      firstLevel: SECTIONS,
      secondLevelOrder: ['industries', 'services', 'customers'],
    });
    assert.deepEqual(titles(findNode(tree, '/us/en/home/what-we-do')), [
      'Industries', 'Services', 'Customers', 'Products',
    ]);
    assert.deepEqual(titles(findNode(tree, '/us/en/home/what-we-do/industries')), ['Banking', 'Retail']);
  });
});

describe('isWithin, openingLevel and backTarget', () => {
  const tree = buildMenuTree(SITE_ROWS, '/us/en/home', 3, { firstLevel: SECTIONS });
  const work = findNode(tree, '/us/en/home/what-we-do');
  const industries = findNode(tree, '/us/en/home/what-we-do/industries');
  const products = findNode(tree, '/us/en/home/what-we-do/products');
  const banking = findNode(tree, '/us/en/home/what-we-do/industries/banking');
  const careers = findNode(tree, '/us/en/home/careers');

  it('marks the branch of the current page', () => {
    assert.ok(isWithin(banking, work));
    assert.ok(isWithin(industries, industries));
    assert.ok(!isWithin(careers, work));
    assert.ok(!isWithin(null, work));
  });

  it('opens on the main sections on the home page or a page outside the tree', () => {
    assert.equal(openingLevel(tree, tree), tree);
    assert.equal(openingLevel(tree, null), tree);
  });

  it('opens on the sub-pages of a main section', () => {
    assert.equal(openingLevel(tree, work), work);
  });

  it('opens a deeper page with sub-pages on its own level, between its siblings', () => {
    assert.equal(openingLevel(tree, industries), work);
  });

  it('opens a page without sub-pages on itself (the suggestions)', () => {
    assert.equal(openingLevel(tree, products), products);
    assert.equal(openingLevel(tree, banking), banking);
    assert.equal(openingLevel(tree, careers), careers);
  });

  it('goes back one level, but never deeper than the main sections', () => {
    assert.equal(backTarget(work), tree);
    assert.equal(backTarget(products), work);
    assert.equal(backTarget(banking), work);
    assert.equal(backTarget(tree), null);
  });
});
