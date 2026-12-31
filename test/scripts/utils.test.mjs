/*
 * Unit tests of the helpers shared by blocks (scripts/utils.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  hrefOf, isSafeUrl, normalizeKey, textOf,
} from '../../scripts/utils.js';

/**
 * A stand-in for a block cell: its text and, optionally, the href of the link inside it.
 * @param {string} text
 * @param {string} [href]
 */
function fakeCell(text, href) {
  const link = href ? { getAttribute: () => href } : null;
  return { textContent: text, querySelector: () => link };
}

describe('field names', () => {
  it('camelCase, kebab-case and labels all match', () => {
    assert.equal(normalizeKey('menuRootPath'), 'menurootpath');
    assert.equal(normalizeKey('menu-root-path'), 'menurootpath');
    assert.equal(normalizeKey(' Menu Root Path '), 'menurootpath');
    assert.equal(normalizeKey(undefined), '');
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

describe('cell values', () => {
  it('reads the trimmed text of a cell', () => {
    assert.equal(textOf(fakeCell('  Privacy Notice \n')), 'Privacy Notice');
    assert.equal(textOf(undefined), '');
  });

  it('reads the link of a cell, or the path written as text', () => {
    assert.equal(hrefOf(fakeCell('Privacy Notice', '/us/en/privacy')), '/us/en/privacy');
    assert.equal(hrefOf(fakeCell(' /us/en/privacy ')), '/us/en/privacy');
    assert.equal(hrefOf(undefined), '');
  });
});
