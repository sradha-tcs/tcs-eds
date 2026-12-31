/*
 * Unit tests of the Header logo bar configuration
 * (blocks/tcs-structure/header/header-config.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classesOf, isBrandBar, isNavPage, keyOf, menuDepthOf, normalizeHeaderConfig, safeHref,
} from '../../../../blocks/tcs-structure/header/header-config.js';

describe('keyOf', () => {
  it('property names, labels and class names give the same key', () => {
    ['tcsLogoAlt', 'tcs-logo-alt', 'TCS Logo Alt', ' tcslogoalt '].forEach((name) => {
      assert.equal(keyOf(name), 'tcslogoalt');
    });
  });
});

describe('isBrandBar', () => {
  it('an empty Header (the site header, or a Header from before the logo bar) is not', () => {
    assert.equal(isBrandBar({}), false);
    assert.equal(isBrandBar({ classesanchor: 'top' }), false);
  });
  it('any logo bar property makes it one', () => {
    assert.equal(isBrandBar({ tcslogo: '' }), true);
    assert.equal(isBrandBar({ stickymobile: 'false' }), true);
  });
});

describe('defaults', () => {
  it('overlay, transparent, not sticky, default alt texts, no links, depth 3', () => {
    const config = normalizeHeaderConfig({});
    assert.equal(config.display, 'overlay');
    assert.equal(config.style, 'transparent');
    assert.deepEqual(config.sticky, { mobile: false, tablet: false, desktop: false });
    assert.equal(config.tcsLogoAlt, 'Tata Consultancy Services');
    assert.equal(config.tataLogoAlt, 'TATA Group');
    assert.equal(config.tcsLogoLink, '');
    assert.equal(config.tataLogoLink, '');
    assert.deepEqual(config.menu, { rootPath: '', depth: 3 });
  });
});

describe('authored values', () => {
  const config = normalizeHeaderConfig({
    tcslogoalt: ' TCS home ',
    tcslogolink: '/en/home',
    tatalogoalt: 'Tata',
    tatalogolink: 'https://www.tata.com/',
    headerdisplay: 'standard-header',
    headerstyle: 'solid',
    stickymobile: 'true',
    stickytablet: 'false',
    stickydesktop: 'true',
    menurootpath: '/curated-design-pages',
    menudepth: '2',
  });
  it('reads every field', () => {
    assert.equal(config.tcsLogoAlt, 'TCS home');
    assert.equal(config.tcsLogoLink, '/en/home');
    assert.equal(config.tataLogoAlt, 'Tata');
    assert.equal(config.tataLogoLink, 'https://www.tata.com/');
    assert.equal(config.display, 'standard');
    assert.equal(config.style, 'solid');
    assert.deepEqual(config.sticky, { mobile: true, tablet: false, desktop: true });
    assert.deepEqual(config.menu, { rootPath: '/curated-design-pages', depth: 2 });
  });
  it('unknown options fall back to the defaults', () => {
    const other = normalizeHeaderConfig({ headerdisplay: 'floating', headerstyle: 'glass' });
    assert.equal(other.display, 'overlay');
    assert.equal(other.style, 'transparent');
  });
  it('empty alt texts use the defaults', () => {
    assert.equal(normalizeHeaderConfig({ tcslogoalt: '  ' }).tcsLogoAlt, 'Tata Consultancy Services');
  });
});

describe('safeHref', () => {
  it('keeps site paths, fragments and http(s) URLs', () => {
    ['/', '/en/home', '#main', 'https://www.tata.com/', 'http://example.com/x'].forEach((href) => {
      assert.equal(safeHref(href), href);
    });
  });
  it('drops scripts, data, protocol-relative and plain text', () => {
    // a script URL is the input under test here, never executed
    // eslint-disable-next-line no-script-url
    ['javascript:alert(1)', 'data:text/html,x', '//evil.example', 'tata.com', 'https://', ''].forEach((href) => {
      assert.equal(safeHref(href), '');
    });
  });
});

describe('isNavPage', () => {
  const nav = '/references/header-references/nav';
  it('the navigation page on the site and in the editor', () => {
    assert.equal(isNavPage('/references/header-references/nav', nav), true);
    assert.equal(isNavPage('/content/tcs-eds/references/header-references/nav.html', nav), true);
    assert.equal(isNavPage('/content/tcs-eds/references/header-references/nav.html', '/content/tcs-eds/references/header-references/nav.html'), true);
  });
  it('any other page', () => {
    assert.equal(isNavPage('/', nav), false);
    assert.equal(isNavPage('/en/about', nav), false);
    assert.equal(isNavPage('/references/header-references/subnav', nav), false);
    assert.equal(isNavPage('/references/header-references/nav-old', nav), false);
    assert.equal(isNavPage('/en/', ''), false);
  });
});

describe('menuDepthOf', () => {
  it('clamps to 1-3 and falls back to 3', () => {
    assert.equal(menuDepthOf('1'), 1);
    assert.equal(menuDepthOf('0'), 1);
    assert.equal(menuDepthOf('7'), 3);
    assert.equal(menuDepthOf(''), 3);
    assert.equal(menuDepthOf('deep'), 3);
  });
});

describe('classesOf', () => {
  it('site header: style, display and each sticky breakpoint', () => {
    const config = normalizeHeaderConfig({ stickymobile: 'true', stickydesktop: 'true' });
    assert.deepEqual(classesOf(config, { siteHeader: true }), [
      'header-brand-bar', 'header-transparent', 'header-overlay', 'header-sticky-mobile', 'header-sticky-desktop',
    ]);
  });
  it('a Header in a section: style only, it stays in the section flow', () => {
    const config = normalizeHeaderConfig({ headerstyle: 'solid', headerdisplay: 'standard-header', stickytablet: 'true' });
    assert.deepEqual(classesOf(config, { siteHeader: false }), ['header-brand-bar', 'header-solid']);
  });
});
