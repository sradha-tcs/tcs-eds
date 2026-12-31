/*
 * Unit tests of the Footer settings and rules (blocks/tcs-structure/footer/footer-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOOTER_PATH, FIELDS, LABELS, isSwitchedOn, siteName, withCurrentYear,
} from '../../../../blocks/tcs-structure/footer/footer-config.js';
import { normalizeKey } from '../../../../scripts/utils.js';

describe('footer fields', () => {
  it('reads every field of the Footer model', () => {
    const modelFields = [
      'conversationCanvasPath', 'copyright', 'secondaryFooterLinks', 'socialMediaLinks',
      'tcsLogo', 'tcsLogoAlt', 'tcsLogoLink',
      'tataLogo', 'tataLogoAlt', 'tataLogoLink',
    ];
    assert.deepEqual(modelFields.map(normalizeKey), FIELDS);
  });

  it('loads the footer page of the site by default', () => {
    assert.equal(DEFAULT_FOOTER_PATH, '/references/footer-references/footer');
  });
});

describe('copyright year', () => {
  it('replaces {year} with the given year', () => {
    assert.equal(withCurrentYear('©TATA Consultancy Services {year}', 2027), '©TATA Consultancy Services 2027');
  });

  it('replaces every {year} and keeps text without one', () => {
    assert.equal(withCurrentYear('{year} - {year}', 2027), '2027 - 2027');
    assert.equal(withCurrentYear('©TATA Consultancy Services', 2027), '©TATA Consultancy Services');
    assert.equal(withCurrentYear(undefined, 2027), '');
  });
});

describe('open in new window', () => {
  it('is on only for "true"', () => {
    assert.equal(isSwitchedOn('true'), true);
    assert.equal(isSwitchedOn(' TRUE '), true);
    assert.equal(isSwitchedOn('false'), false);
    assert.equal(isSwitchedOn(''), false);
    assert.equal(isSwitchedOn(undefined), false);
  });

  it('tells screen readers that the link opens a new tab', () => {
    assert.equal(LABELS.newWindow, ' (opens in a new tab)');
  });
});

describe('names for social media links without alt text', () => {
  it('is the site name of the address, without www.', () => {
    assert.equal(siteName('https://www.linkedin.com/company/tata-consultancy-services'), 'linkedin.com');
    assert.equal(siteName('https://youtube.com/user/tcsvideochannel'), 'youtube.com');
  });

  it('is empty for page paths and invalid addresses', () => {
    assert.equal(siteName('/us/en/home'), '');
    assert.equal(siteName(''), '');
  });
});
