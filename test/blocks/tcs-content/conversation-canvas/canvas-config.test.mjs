/*
 * Unit tests of the Conversation Canvas settings and menu rules
 * (blocks/tcs-content/conversation-canvas/canvas-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROMPTS, LABELS, MENU_ORDER, actionStyle, buildMenuTree, defaultMenuRoot, menuPlace,
  menuTitle, pageLink, parseMenuDepth, promptList, toSitePath,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-config.js';

/** The page paths of the site's query index (no titles), as on 2026-12-31. */
const INDEX = [
  '/', '/references/header-references/nav', '/references/footer-references/footer',
  '/us', '/us/en', '/us/en/home',
  '/us/en/home/investors', '/us/en/home/careers', '/us/en/home/careers/students',
  '/us/en/home/what-we-do', '/us/en/home/what-we-do/cloud', '/us/en/home/what-we-do/cloud/aws',
].map((path) => ({ path }));
const PATHS = INDEX.map((row) => row.path);

describe('menu depth', () => {
  it('is a whole number from 1 to 3, 1 by default', () => {
    assert.equal(parseMenuDepth(''), 1);
    assert.equal(parseMenuDepth('abc'), 1);
    assert.equal(parseMenuDepth('2'), 2);
    assert.equal(parseMenuDepth(0), 1);
    assert.equal(parseMenuDepth('9'), 3);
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
    assert.deepEqual(tree.map((page) => page.title), ['What we do', 'Careers', 'Investors']);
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

  it('puts the main menu pages in the TCS order, whatever the index order', () => {
    const home = '/us/en/home';
    // the order of the site's page index on 2027-01-01
    const rows = ['', '/investors', '/careers', '/what-we-do', '/events', '/insights', '/who-we-are']
      .map((path) => ({ path: `${home}${path}` }));
    assert.deepEqual(
      buildMenuTree(rows, home, 1).map((page) => page.title),
      ['What we do', 'Who we are', 'Insights', 'Careers', 'Events', 'Investors'],
    );
  });

  it('finds a page by its path or by its title', () => {
    assert.equal(menuPlace({ path: '/us/en/home/events', title: 'Events' }), 4);
    assert.equal(menuPlace({ path: '/us/en/home/newsroom', title: 'News & Events' }), 4);
    assert.equal(menuPlace({ path: '/us/en/home/about', title: 'Who We Are' }), 1);
  });

  it('puts pages that are not in the list last, in the index order', () => {
    const home = '/us/en/home';
    const rows = ['', '/blog', '/careers', '/contact', '/what-we-do']
      .map((path) => ({ path: `${home}${path}` }));
    assert.deepEqual(
      buildMenuTree(rows, home, 1).map((page) => page.title),
      ['What we do', 'Careers', 'Blog', 'Contact'],
    );
    assert.equal(menuPlace({ path: `${home}/blog`, title: 'Blog' }), MENU_ORDER.length);
  });

  it('keeps sub-pages in the index order', () => {
    const home = '/us/en/home';
    const rows = ['', '/what-we-do', '/what-we-do/services', '/what-we-do/insights']
      .map((path) => ({ path: `${home}${path}` }));
    const [whatWeDo] = buildMenuTree(rows, home, 2);
    assert.deepEqual(whatWeDo.children.map((page) => page.title), ['Services', 'Insights']);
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

describe('search bar prompts', () => {
  it('are the 5 standard prompts when nothing is authored', () => {
    assert.deepEqual(promptList('', []), [...DEFAULT_PROMPTS]);
    assert.equal(DEFAULT_PROMPTS.length, 5);
  });

  it('start with the water mark and leave out its repeat (extra spaces too)', () => {
    const prompts = promptList('Ask us about transformational  AI', []);
    assert.equal(prompts[0], 'Ask us about transformational AI');
    assert.equal(prompts.length, 5);
  });

  it('use the authored prompts instead of the standard ones', () => {
    assert.deepEqual(
      promptList('Ask us a question', ['Ask about careers', ' ', 'Ask about careers']),
      ['Ask us a question', 'Ask about careers'],
    );
  });
});
