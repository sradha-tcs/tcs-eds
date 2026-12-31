/*
 * Unit tests of the shared helpers of the form block (blocks/tcs-content/form/tcs-utils.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACKS, fill, indexFields, isSafeUrl, itemsOf, propOf, setPlaceholders, spanOfElement, t,
  telHref, toPublishedPath,
} from '../../../../blocks/tcs-content/form/tcs-utils.js';

describe('placeholders', () => {
  it('fills {name} slots and keeps unknown ones', () => {
    assert.equal(fill('Save at least {count} entries.', { count: 2 }), 'Save at least 2 entries.');
    assert.equal(fill('{a} {b}', { a: 1 }), '1 {b}');
  });
  it('uses the sheet text, else the English fallback, else the key', () => {
    setPlaceholders({});
    assert.equal(t('back'), FALLBACKS.back);
    setPlaceholders({ back: 'Zurück' });
    assert.equal(t('back'), 'Zurück');
    assert.equal(t('noSuchKey'), 'noSuchKey');
    setPlaceholders({});
  });
  it('has an English fallback for every key the prompt lists', () => {
    ['back', 'charactersLeft', 'chooseDate', 'clearDate', 'contactDetails', 'dateAfterStart',
      'dateNotPast', 'dateUnavailable', 'deleteEntry', 'entryDeleted', 'entrySaved', 'fieldCgpa',
      'fieldPercentage', 'formUnit', 'nextMonth', 'opensInNewTab', 'previousMonth',
      'repeaterMinimum', 'saveDetails', 'savedEntries', 'startDate', 'today', 'yes']
      .forEach((key) => assert.ok(FALLBACKS[key], key));
  });
});

describe('isSafeUrl', () => {
  it('accepts https and site paths', () => {
    assert.equal(isSafeUrl('https://example.com/x'), true);
    assert.equal(isSafeUrl('/en/contact'), true);
  });
  it('accepts http, mailto and tel for links only', () => {
    assert.equal(isSafeUrl('mailto:a@example.com'), false);
    assert.equal(isSafeUrl('mailto:a@example.com', { links: true }), true);
    assert.equal(isSafeUrl('tel:+15550100', { links: true }), true);
    assert.equal(isSafeUrl('http://example.com', { links: true }), true);
  });
  it('refuses scripts, data, protocol-relative and relative URLs', () => {
    // eslint-disable-next-line no-script-url
    assert.equal(isSafeUrl('javascript:alert(1)', { links: true }), false);
    assert.equal(isSafeUrl('data:text/html,x', { links: true }), false);
    assert.equal(isSafeUrl('//evil.example'), false);
    assert.equal(isSafeUrl('/\\evil.example'), false);
    assert.equal(isSafeUrl('contact'), false);
    assert.equal(isSafeUrl(''), false);
  });
});

describe('toPublishedPath', () => {
  it('maps AEM page paths like paths.json', () => {
    assert.equal(toPublishedPath('/content/tcs/us/en/contact.html'), '/en/contact');
    assert.equal(toPublishedPath('/content/tcs/us/en'), '/en/');
    assert.equal(toPublishedPath('/content/tcs/language-masters/en/about.html#team'), '/language-masters/en/about#team');
  });
  it('leaves other values unchanged', () => {
    assert.equal(toPublishedPath('/content/dam/tcs/file.pdf'), '/content/dam/tcs/file.pdf');
    assert.equal(toPublishedPath('/en/contact'), '/en/contact');
    assert.equal(toPublishedPath('https://example.com'), 'https://example.com');
  });
});

describe('field helpers', () => {
  it('builds tel: links', () => {
    assert.equal(telHref('+1 555 0100'), 'tel:+15550100');
    assert.equal(telHref('(555) 0100'), 'tel:5550100');
    assert.equal(telHref(''), '');
  });
  it('reads both item shapes and indexes nested fields', () => {
    const def = {
      ':itemsOrder': ['a', 'panel'],
      ':items': {
        a: { id: 'a-id' },
        panel: { id: 'p-id', items: [{ id: 'b-id' }] },
      },
    };
    assert.equal(itemsOf(def).length, 2);
    assert.deepEqual([...indexFields(def).keys()], ['a-id', 'p-id', 'b-id']);
    assert.deepEqual(itemsOf({}), []);
  });
  it('reads custom properties before the field', () => {
    assert.equal(propOf({ properties: { x: 1 }, x: 2 }, 'x'), 1);
    assert.equal(propOf({ x: 2 }, 'x'), 2);
    assert.equal(propOf(undefined, 'x'), undefined);
  });
  it('reads the col-N span of an element', () => {
    assert.equal(spanOfElement({ classList: ['field-wrapper', 'col-4'] }), 4);
    assert.equal(spanOfElement({ classList: [] }), 12);
    assert.equal(spanOfElement(null), 12);
  });
});
