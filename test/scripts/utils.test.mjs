/*
 * Unit tests of the shared block helpers (scripts/utils.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeUrl, localeRoot, pageLink, prefersReducedMotion, toSitePath, uniqueId,
} from '../../scripts/utils.js';

describe('isSafeUrl', () => {
  it('accepts http(s), mailto, tel and relative links', () => {
    [
      'https://www.tcs.com/', 'http://example.com', 'mailto:info@tcs.com', 'tel:+911234',
      '/en/careers', './page', '../page', '#top', '?q=ai', 'page.html',
    ].forEach((url) => assert.ok(isSafeUrl(url), url));
  });

  it('rejects scripts, data and other schemes, and empty values', () => {
    // built from parts, so the no-script-url lint rule doesn't read the test data as code
    const script = 'javascript';
    [
      `${script}:alert(1)`, ` Java${script.slice(4)}:alert(1)`, 'data:text/html,x', 'vbscript:x',
      'ftp://example.com', '', '   ', undefined,
    ].forEach((url) => assert.ok(!isSafeUrl(url), String(url)));
  });
});

describe('localeRoot', () => {
  it('gives the locale home of a page', () => {
    assert.equal(localeRoot('/en/what-we-do/cloud'), '/en');
    assert.equal(localeRoot('/de-de/'), '/de-de');
    assert.equal(localeRoot('/language-masters/en/careers'), '/language-masters/en');
  });

  it('gives an empty string for a path without a locale', () => {
    assert.equal(localeRoot('/'), '');
    assert.equal(localeRoot('/careers'), '');
    assert.equal(localeRoot('/language-masters'), '');
    assert.equal(localeRoot(undefined), '');
  });
});

describe('toSitePath', () => {
  it('turns an AEM author page path into its published path', () => {
    assert.equal(toSitePath('/content/tcs-eds/us/en/home.html'), '/us/en/home');
    assert.equal(toSitePath('/content/tcs-eds/us/en/home'), '/us/en/home');
    assert.equal(toSitePath('/content/tcs-eds.html'), '/');
  });

  it('keeps a published path, without .html', () => {
    assert.equal(toSitePath('/us/en/home'), '/us/en/home');
    assert.equal(toSitePath('/us/en/careers.html'), '/us/en/careers');
    assert.equal(toSitePath('/'), '/');
  });

  it('leaves DAM paths and empty values alone', () => {
    assert.equal(toSitePath('/content/dam/tcs-eds/logo.png'), '/content/dam/tcs-eds/logo.png');
    assert.equal(toSitePath(''), '');
    assert.equal(toSitePath(undefined), '');
  });
});

describe('pageLink', () => {
  const authorPage = '/content/tcs-eds/references/canvas-references/conversation-canvas.html';

  it('links to the author page while editing on AEM author', () => {
    assert.equal(pageLink('/us/en/careers', authorPage), '/content/tcs-eds/us/en/careers.html');
    assert.equal(pageLink('/', authorPage), '/content/tcs-eds.html');
  });

  it('keeps the published path on the published site', () => {
    assert.equal(pageLink('/us/en/careers', '/us/en/home'), '/us/en/careers');
    assert.equal(pageLink('/us/en/careers', undefined), '/us/en/careers');
    // a published path may start with /content/ too (no .html): not author
    assert.equal(pageLink('/us/en/careers', '/content/index'), '/us/en/careers');
  });
});

describe('uniqueId', () => {
  it('counts up per prefix', () => {
    assert.equal(uniqueId('test-a'), 'test-a-1');
    assert.equal(uniqueId('test-a'), 'test-a-2');
    assert.equal(uniqueId('test-b'), 'test-b-1');
  });
});

describe('prefersReducedMotion', () => {
  it('is false outside a browser', () => {
    assert.equal(prefersReducedMotion(), false);
  });
});
