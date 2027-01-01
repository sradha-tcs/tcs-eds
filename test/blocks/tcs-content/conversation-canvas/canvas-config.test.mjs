/*
 * Unit tests of the Conversation Canvas settings and menu rules
 * (blocks/tcs-content/conversation-canvas/canvas-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROMPTS, LABELS, MENU_DEPTH, actionStyle, buildMenuTree, defaultMenuRoot, menuPlace,
  menuTitle, menuTrail, openingView, pageLink, parseMenuDepth, previousView, promptList,
  toSitePath,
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
  it('is a whole number of 1 or more, 1 by default', () => {
    assert.equal(parseMenuDepth(''), 1);
    assert.equal(parseMenuDepth('abc'), 1);
    assert.equal(parseMenuDepth('2'), 2);
    assert.equal(parseMenuDepth(0), 1);
    assert.equal(parseMenuDepth('5'), 5);
    assert.equal(parseMenuDepth('100'), MENU_DEPTH.MAX);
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

  it('puts the second level in the TCS order too', () => {
    const wwd = '/us/en/home/what-we-do';
    const rows = ['/us/en/home', wwd, ...['research-innovation', 'services', 'products', 'customers',
      'partnerships', 'industries'].map((name) => `${wwd}/${name}`)].map((path) => ({ path }));
    const [whatWeDo] = buildMenuTree(rows, '/us/en/home', 2);
    assert.deepEqual(
      whatWeDo.children.map((page) => page.title),
      ['Industries', 'Services', 'Customers', 'Partnerships', 'Research innovation', 'Products'],
    );
  });

  it('finds a page by its path or by its title', () => {
    assert.equal(menuPlace({ path: '/us/en/home/events', title: 'Events' }, 1), 4);
    assert.equal(menuPlace({ path: '/us/en/home/newsroom', title: 'News & Events' }, 1), 4);
    assert.equal(menuPlace({ path: '/us/en/home/about', title: 'Who We Are' }, 1), 1);
    assert.equal(menuPlace({ path: '/x/research', title: 'Research & Innovation' }, 2), 4);
  });

  it('puts the other pages after the listed ones, in alphabetical order', () => {
    const home = '/us/en/home';
    const rows = ['', '/contact', '/careers', '/blog', '/what-we-do']
      .map((path) => ({ path: `${home}${path}` }));
    assert.deepEqual(
      buildMenuTree(rows, home, 1).map((page) => page.title),
      ['What we do', 'Careers', 'Blog', 'Contact'],
    );
    assert.equal(menuPlace({ path: `${home}/blog`, title: 'Blog' }, 1), Infinity);
  });

  it('lists deeper levels alphabetically', () => {
    const base = '/us/en/home/what-we-do/industries';
    const rows = ['/us/en/home', '/us/en/home/what-we-do', base,
      ...['retail', 'banking', 'insurance'].map((name) => `${base}/${name}`)]
      .map((path) => ({ path }));
    const industries = buildMenuTree(rows, '/us/en/home', 3)[0].children[0];
    assert.deepEqual(industries.children.map((page) => page.title), ['Banking', 'Insurance', 'Retail']);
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

  it('names a row, a chevron button and its panel after their page', () => {
    assert.equal(LABELS.subPages('Industries'), 'Industries: sub-pages');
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

describe('which row the menu shows', () => {
  const home = '/us/en/home';
  const wwd = `${home}/what-we-do`;
  // depth 3: What we do › Industries › Banking, What we do › Services › Cloud, Customers
  const rows = [home, `${home}/careers`, wwd, `${wwd}/industries`, `${wwd}/industries/banking`,
    `${wwd}/services`, `${wwd}/services/cloud`, `${wwd}/customers`].map((path) => ({ path }));
  const pages = buildMenuTree(rows, home, 3);
  const titles = (owner) => owner.map((page) => page.title);

  it('follows the trail from the main row down to the page', () => {
    assert.deepEqual(titles(menuTrail(pages, `${wwd}/services/cloud`)), ['What we do', 'Services', 'Cloud']);
    // a page below the Menu depth: the trail ends at its deepest menu page
    assert.deepEqual(titles(menuTrail(pages, `${wwd}/services/cloud/aws`)), ['What we do', 'Services', 'Cloud']);
    assert.deepEqual(menuTrail(pages, home), []);
  });

  it('shows the main row on the home page and on a main-row page without sub-pages', () => {
    assert.deepEqual(openingView(pages, home), { owner: [], suggestions: false });
    assert.deepEqual(openingView(pages, `${home}/careers`), { owner: [], suggestions: false });
  });

  it('shows the sub-pages of a main-row page', () => {
    const view = openingView(pages, wwd);
    assert.deepEqual(titles(view.owner), ['What we do']);
    assert.equal(view.suggestions, false);
  });

  it('shows the pages of its own level on a deeper page with sub-pages', () => {
    const view = openingView(pages, `${wwd}/industries`);
    assert.deepEqual(titles(view.owner), ['What we do']); // Industries, Services, Customers
  });

  it('shows the suggestions on a last-level page', () => {
    const cloud = openingView(pages, `${wwd}/services/cloud`);
    assert.deepEqual(titles(cloud.owner), ['What we do', 'Services', 'Cloud']);
    assert.equal(cloud.suggestions, true);
    assert.equal(openingView(pages, `${wwd}/customers`).suggestions, true);
  });

  it('goes back one level at a time', () => {
    const cloud = openingView(pages, `${wwd}/services/cloud`);
    const level2 = previousView(cloud);
    assert.deepEqual(level2, { owner: [pages[0]], suggestions: false }); // Industries, Services, …
    assert.deepEqual(previousView(level2), { owner: [], suggestions: false }); // the main row
  });

  it('works for a deeper Menu depth', () => {
    const banking = `${wwd}/industries/banking`;
    const deep = buildMenuTree([...rows, { path: `${banking}/retail` }], home, 4);
    // Banking has sub-pages now: the row of its level (the industries), one level up: level 2
    const view = openingView(deep, banking);
    assert.deepEqual(titles(view.owner), ['What we do', 'Industries']);
    assert.deepEqual(titles(previousView(view).owner), ['What we do']);
    assert.equal(openingView(deep, `${banking}/retail`).suggestions, true);
  });
});
