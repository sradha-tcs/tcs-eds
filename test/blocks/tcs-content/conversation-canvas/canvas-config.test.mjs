/*
 * Unit tests of the Conversation Canvas settings and menu rules
 * (blocks/tcs-content/conversation-canvas/canvas-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LABELS, actionStyle, buildMenuTree, defaultMenuRoot, isSafeUrl, menuTitle, normalizeKey,
  pageLink, parseMenuDepth, toSitePath,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-config.js';

/** The page paths of the site's query index (no titles), as on 2026-12-31. */
const INDEX = [
  '/', '/references/header-references/nav', '/references/footer-references/footer',
  '/us', '/us/en', '/us/en/home',
  '/us/en/home/investors', '/us/en/home/careers', '/us/en/home/careers/students',
  '/us/en/home/what-we-do', '/us/en/home/what-we-do/cloud', '/us/en/home/what-we-do/cloud/aws',
].map((path) => ({ path }));
const PATHS = INDEX.map((row) => row.path);

describe('field names', () => {
  it('camelCase, kebab-case and labels all match', () => {
    assert.equal(normalizeKey('menuRootPath'), 'menurootpath');
    assert.equal(normalizeKey('menu-root-path'), 'menurootpath');
    assert.equal(normalizeKey(' Menu Root Path '), 'menurootpath');
    assert.equal(normalizeKey(undefined), '');
  });
});

describe('menu depth', () => {
  it('is a whole number from 1 to 3, 1 by default', () => {
    assert.equal(parseMenuDepth(''), 1);
    assert.equal(parseMenuDepth('abc'), 1);
    assert.equal(parseMenuDepth('2'), 2);
    assert.equal(parseMenuDepth(0), 1);
    assert.equal(parseMenuDepth('9'), 3);
  });
});

describe('safe links', () => {
  it('accepts web, mail, phone and relative links', () => {
    ['https://tcs.com', 'http://tcs.com', 'mailto:a@b.c', 'tel:+1', '/us/en', '#top', '?q=1', 'page']
      .forEach((url) => assert.ok(isSafeUrl(url), url));
  });

  it('rejects script and data links and empty values', () => {
    // the scheme is joined here so the linter doesn't take the test data for a script link
    const script = 'javascript';
    [`${script}:alert(1)`, ' JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x', '', null]
      .forEach((url) => assert.equal(isSafeUrl(url), false, String(url)));
  });
});

describe('page paths on author and on the published site', () => {
  it('removes the author site folder and .html', () => {
    assert.equal(toSitePath('/content/tcs-eds/us/en/home.html'), '/us/en/home');
    assert.equal(toSitePath('/content/tcs-eds.html'), '/');
    assert.equal(toSitePath('/us/en/home'), '/us/en/home');
    assert.equal(toSitePath('/us/en/home/'), '/us/en/home');
    assert.equal(toSitePath(''), '');
  });

  it('keeps DAM paths', () => {
    assert.equal(toSitePath('/content/dam/tcs/logo.png'), '/content/dam/tcs/logo.png');
  });

  it('links to the author page only on author', () => {
    assert.equal(pageLink('/us/en/careers', '/content/tcs-eds/us/en/home.html'), '/content/tcs-eds/us/en/careers.html');
    assert.equal(pageLink('/', '/content/tcs-eds/us/en/home.html'), '/content/tcs-eds.html');
    assert.equal(pageLink('/us/en/careers', '/us/en/home'), '/us/en/careers');
    assert.equal(pageLink('https://tcs.com', '/content/tcs-eds/us/en/home.html'), 'https://tcs.com');
  });
});

describe('default menu root', () => {
  it('steps down from the top folder while a level has only one page', () => {
    assert.equal(defaultMenuRoot(PATHS, '/us/en/home/careers'), '/us/en/home');
    assert.equal(defaultMenuRoot(PATHS, '/us'), '/us/en/home');
  });

  it('starts at the site root on the home page', () => {
    assert.equal(defaultMenuRoot(['/', '/a', '/b'], '/'), '/');
  });
});

describe('menu tree', () => {
  it('lists the sub-pages of the root down to the depth', () => {
    const tree = buildMenuTree(INDEX, '/us/en/home', 1);
    assert.deepEqual(tree.map((page) => page.title), ['Investors', 'Careers', 'What we do']);
    assert.ok(tree.every((page) => page.children.length === 0));
  });

  it('adds sub-pages for depth 2 and 3', () => {
    const two = buildMenuTree(INDEX, '/us/en/home', 2);
    const whatWeDo = two.find((page) => page.path === '/us/en/home/what-we-do');
    assert.deepEqual(whatWeDo.children.map((page) => page.title), ['Cloud']);
    assert.equal(whatWeDo.children[0].children.length, 0);

    const three = buildMenuTree(INDEX, '/us/en/home', 3);
    const cloud = three.find((page) => page.path === '/us/en/home/what-we-do').children[0];
    assert.deepEqual(cloud.children.map((page) => page.title), ['Aws']);
  });

  it('leaves out noindex pages and the header and footer fragments', () => {
    const rows = [...INDEX, { path: '/us/en/home/hidden', robots: 'noindex' }];
    assert.ok(!buildMenuTree(rows, '/us/en/home', 1).some((page) => page.path.endsWith('hidden')));
    assert.ok(!buildMenuTree(rows, '/', 1).some((page) => page.path.startsWith('/references')));
  });

  it('uses the index title when there is one', () => {
    assert.equal(menuTitle({ path: '/us/en/home/what-we-do', title: 'Services' }), 'Services');
    assert.equal(menuTitle({ path: '/us/en/home/what-we-do' }), 'What we do');
  });
});

describe('quick action look', () => {
  it('defaults to a primary button', () => {
    assert.deepEqual(actionStyle([]), { view: 'button', type: 'primary', icon: 'arrow-right' });
  });

  it('reads the Views, Type and Icon cells', () => {
    assert.deepEqual(actionStyle(['icon', 'tertiary', 'search']), { view: 'icon', type: 'tertiary', icon: 'search' });
    assert.deepEqual(actionStyle(['link', '']), { view: 'link', type: 'primary', icon: 'arrow-right' });
  });

  it('uses the link formatting when no Type is set', () => {
    assert.equal(actionStyle([], 'em').type, 'secondary');
    assert.equal(actionStyle([], 'strong').type, 'primary');
    assert.equal(actionStyle(['tertiary'], 'em').type, 'tertiary');
  });
});

describe('menu labels', () => {
  it('names the Back button after the row it returns to', () => {
    assert.equal(LABELS.backToMain, 'Back to the main menu');
    assert.equal(LABELS.backTo('What we do'), 'Back to What we do');
  });

  it('names a section row and tells screen readers a pill has sub-pages', () => {
    assert.equal(LABELS.subPages('What we do'), 'What we do: sub-pages');
    assert.equal(`What we do${LABELS.subPagesHint}`, 'What we do (sub-pages)');
  });

  it('names the Home pill', () => {
    assert.equal(LABELS.home, 'Home');
  });
});
