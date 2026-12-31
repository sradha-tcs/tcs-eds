/*
 * Unit tests of the Conversation Canvas menu tree
 * (blocks/tcs-content/conversation-canvas/canvas-tree.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMenuTree, findNode, isWithin, menuTitle, normalizePath, openingLevel,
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
    assert.equal(menuTitle('', '/en/about-us'), 'about us');
    assert.equal(menuTitle(undefined, '/en/cloud'), 'cloud');
  });
});

describe('buildMenuTree', () => {
  it('lists the pages below the root, sorted by title, down to the depth', () => {
    const tree = buildMenuTree(ROWS, '/en', 1);
    assert.equal(tree.path, '/en');
    assert.equal(tree.level, 0);
    assert.deepEqual(titles(tree), ['about us', 'Careers', 'What We Do']);
    assert.deepEqual(titles(findNode(tree, '/en/what-we-do')), []);
  });

  it('nests deeper levels under their parent', () => {
    const tree = buildMenuTree(ROWS, '/en/', 3);
    const work = findNode(tree, '/en/what-we-do');
    assert.deepEqual(titles(work), ['AI', 'Cloud']);
    assert.equal(work.level, 1);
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
});

describe('isWithin and openingLevel', () => {
  const tree = buildMenuTree(ROWS, '/en', 3);
  const work = findNode(tree, '/en/what-we-do');
  const cloud = findNode(tree, '/en/what-we-do/cloud');
  const careers = findNode(tree, '/en/careers');

  it('marks the branch of the current page', () => {
    assert.ok(isWithin(cloud, work));
    assert.ok(isWithin(cloud, cloud));
    assert.ok(!isWithin(careers, work));
    assert.ok(!isWithin(null, work));
  });

  it('opens on the root on the home page or a page outside the tree', () => {
    assert.equal(openingLevel(tree, tree), tree);
    assert.equal(openingLevel(tree, null), tree);
  });

  it('opens on the sub-pages of a first-level page that has some', () => {
    assert.equal(openingLevel(tree, work), work);
  });

  it('opens on the page and its siblings otherwise', () => {
    assert.equal(openingLevel(tree, careers), tree);
    assert.equal(openingLevel(tree, cloud), work);
  });
});
