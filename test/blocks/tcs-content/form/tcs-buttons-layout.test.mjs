/*
 * Unit tests of the Button style / Link and the dropdown Alignment of the form block
 * (blocks/tcs-content/form/tcs-buttons.js, tcs-layout.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BUTTON_STYLES, buttonLinkOf, buttonStyleOf } from '../../../../blocks/tcs-content/form/tcs-buttons.js';
import {
  ALIGNMENTS, alignmentClass, alignmentOf, cardAlignmentOf,
} from '../../../../blocks/tcs-content/form/tcs-layout.js';

describe('buttonStyleOf', () => {
  it('reads a known style, case-insensitive', () => {
    assert.equal(buttonStyleOf({ properties: { buttonStyle: 'Primary' } }), 'primary');
    assert.equal(buttonStyleOf({ buttonStyle: 'outline' }), 'outline');
  });
  it('falls back to default', () => {
    assert.equal(buttonStyleOf({ properties: { buttonStyle: 'loud' } }), 'default');
    assert.equal(buttonStyleOf({}), 'default');
    assert.deepEqual(BUTTON_STYLES, ['default', 'primary', 'secondary', 'tertiary', 'outline']);
  });
});

describe('buttonLinkOf', () => {
  it('maps an AEM page path to its published path', () => {
    assert.deepEqual(
      buttonLinkOf({ properties: { buttonLink: '/content/tcs/us/en/contact.html' } }),
      { href: '/en/contact', newTab: false },
    );
  });
  it('reads Open in a new tab', () => {
    assert.equal(buttonLinkOf({ properties: { buttonLink: 'https://example.com', buttonNewTab: 'true' } }).newTab, true);
    assert.equal(buttonLinkOf({ properties: { buttonLink: 'https://example.com', buttonNewTab: true } }).newTab, true);
  });
  it('refuses unsafe or missing links', () => {
    // eslint-disable-next-line no-script-url
    assert.equal(buttonLinkOf({ properties: { buttonLink: 'javascript:alert(1)' } }), null);
    assert.equal(buttonLinkOf({ properties: { buttonLink: '//evil.example' } }), null);
    assert.equal(buttonLinkOf({}), null);
  });
});

describe('alignment', () => {
  it('reads a known alignment, else left', () => {
    assert.equal(alignmentOf({ properties: { dropdownAlignment: 'Center' } }), 'center');
    assert.equal(alignmentOf({ dropdownAlignment: 'middle' }), 'left');
    assert.deepEqual(ALIGNMENTS, ['left', 'center', 'right']);
  });
  it('applies only to dropdowns narrower than the row', () => {
    assert.equal(alignmentClass('center', 6), 'form-align-center');
    assert.equal(alignmentClass('right', 4), 'form-align-right');
    assert.equal(alignmentClass('right', 12), '');
    assert.equal(alignmentClass('left', 6), '');
  });
});

describe('Contact Card alignment', () => {
  it('is left unless set to right', () => {
    assert.equal(cardAlignmentOf({}), 'left');
    assert.equal(cardAlignmentOf({ properties: { cardAlignment: 'left' } }), 'left');
    assert.equal(cardAlignmentOf({ properties: { cardAlignment: 'Right' } }), 'right');
    assert.equal(cardAlignmentOf({ cardAlignment: 'right' }), 'right');
    assert.equal(cardAlignmentOf({ properties: { cardAlignment: 'center' } }), 'left');
  });
});
