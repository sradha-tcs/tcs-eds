/*
 * Unit tests of the Header logo bar configuration
 * (blocks/tcs-structure/header/header-config.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageLuminance, classesOf, cssUrlOf, isBrandBar, isDarkLuminance, isNavPage, keyOf,
  menuDepthOf, normalizeHeaderConfig, parseColor, relativeLuminance, safeHref,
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

describe('dark or light surface', () => {
  it('relative luminance follows WCAG (white 1, black 0, TCS navy dark, TCS blue 400 light)', () => {
    assert.equal(relativeLuminance([255, 255, 255]), 1);
    assert.equal(relativeLuminance([0, 0, 0]), 0);
    assert.equal(isDarkLuminance(relativeLuminance([10, 33, 50])), true); // #0a2132
    assert.equal(isDarkLuminance(relativeLuminance([24, 83, 160])), true); // #1853a0
    assert.equal(isDarkLuminance(relativeLuminance([97, 150, 214])), false); // #6196d6
    assert.equal(isDarkLuminance(relativeLuminance([245, 245, 245])), false); // #f5f5f5
  });
  it('parses computed colours', () => {
    assert.deepEqual(parseColor('rgb(10, 33, 50)'), { rgb: [10, 33, 50], alpha: 1 });
    assert.deepEqual(parseColor('rgba(0, 0, 0, 0)'), { rgb: [0, 0, 0], alpha: 0 });
    assert.deepEqual(parseColor('rgb(10 33 50 / 50%)'), { rgb: [10, 33, 50], alpha: 0.5 });
    assert.deepEqual(parseColor('color(srgb 1 0 0 / 0.25)'), { rgb: [255, 0, 0], alpha: 0.25 });
    assert.equal(parseColor('transparent'), null);
    assert.equal(parseColor(''), null);
  });
  it('averages opaque pixels only', () => {
    // one black, one white, one transparent pixel
    const data = [0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0];
    assert.equal(averageLuminance(data), 0.5);
    assert.equal(averageLuminance([0, 0, 0, 0]), null);
    assert.equal(averageLuminance([]), null);
  });
  it('reads the URL of a CSS url() value written by proxy-section.js', () => {
    assert.equal(cssUrlOf('url("https://example.com/a.jpg?width=750")'), 'https://example.com/a.jpg?width=750');
    assert.equal(cssUrlOf("url('/media_1.png')"), '/media_1.png');
    assert.equal(cssUrlOf('url("/a%22b.png")'), '/a"b.png');
    assert.equal(cssUrlOf('none'), '');
    assert.equal(cssUrlOf(''), '');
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
