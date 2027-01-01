/*
 * Unit tests of the shared helpers of the form block (blocks/tcs-content/form/tcs-utils.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACKS, addValidator, fill, formModelOf, inEditor, indexFields, isSafeUrl, itemsOf,
  localeRootOf,
  propOf, runValidators, setPlaceholders, spanOfElement, t, telHref, toPublishedPath,
} from '../../../../blocks/tcs-content/form/tcs-utils.js';
import { EMAIL, listOf } from '../../../../blocks/tcs-content/form/components/contact-card/contact-card.js';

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
  it('refuses control characters and backslashes the URL parser would drop (SEC-02)', () => {
    ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\u0000/evil.example',
      '/\\\\evil.example', '/en\\contact', 'https://example.com/\u007F']
      .forEach((url) => assert.equal(isSafeUrl(url, { links: true }), false, JSON.stringify(url)));
  });
  it('keeps site paths with a query or a hash', () => {
    assert.equal(isSafeUrl('/en/contact?from=form#top'), true);
  });
});

describe('localeRootOf', () => {
  it('finds the locale root of a page path', () => {
    assert.equal(localeRootOf('/en-us/forms/request'), '/en-us/');
    assert.equal(localeRootOf('/language-masters/en/forms'), '/language-masters/en/');
    assert.equal(localeRootOf('/design-block-masters/en/x'), '/design-block-masters/en/');
    assert.equal(localeRootOf('/drafts/form'), '/');
    assert.equal(localeRootOf('/language-masters'), '/');
    assert.equal(localeRootOf(), '/');
  });
});

// a field wrapper and a form as runValidators reads them
const wrapperStub = (hidden = false) => ({ closest: () => (hidden ? {} : null) });
const formStub = (wrappers) => ({ querySelectorAll: () => wrappers });

describe('site validators', () => {
  it('runs the check of every shown field and fails when one fails', () => {
    const good = wrapperStub();
    const bad = wrapperStub();
    addValidator(good, () => true);
    addValidator(bad, () => false);
    assert.equal(runValidators(formStub([good])), true);
    assert.equal(runValidators(formStub([good, bad])), false);
  });
  it('runs every check (each shows its message), not only up to the first failure', () => {
    const calls = [];
    const first = wrapperStub();
    const second = wrapperStub();
    addValidator(first, () => { calls.push(1); return false; });
    addValidator(second, () => { calls.push(2); return false; });
    runValidators(formStub([first, second]));
    assert.deepEqual(calls, [1, 2]);
  });
  it('skips hidden and Saved Entries fields and fields without a check', () => {
    const hidden = wrapperStub(true);
    addValidator(hidden, () => false);
    assert.equal(runValidators(formStub([hidden, wrapperStub()])), true);
  });
  it('keeps one check per field (a field rendered again replaces it)', () => {
    const field = wrapperStub();
    addValidator(field, () => false);
    addValidator(field, () => true);
    assert.equal(runValidators(formStub([field])), true);
    assert.equal(runValidators(null), true);
  });
});

describe('formModelOf', () => {
  it('has no model for sheet forms or forms without an id', async () => {
    assert.equal(await formModelOf({ dataset: { id: 'f1', rules: 'false' } }), null);
    assert.equal(await formModelOf({ dataset: {} }), null);
    assert.equal(await formModelOf(null), null);
  });
});

describe('Contact Card lists', () => {
  it('splits comma separated values, trimmed, without empty items', () => {
    assert.deepEqual(listOf(' a@example.com , ,b@example.com,'), ['a@example.com', 'b@example.com']);
    assert.deepEqual(listOf(undefined), []);
  });
  it('links email addresses only', () => {
    assert.equal(EMAIL.test('jane.doe@example.com'), true);
    ['jane', 'jane@example', 'jane doe@example.com', '<a>@example.com', 'a@b.c d']
      .forEach((value) => assert.equal(EMAIL.test(value), false, value));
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

describe('inEditor', () => {
  // the page (html classes) and the editor's mode as Universal Editor sets them
  const setPage = (classes, mode) => {
    global.window = mode === undefined ? {} : { currentMode: mode };
    const classList = { contains: (name) => classes.includes(name) };
    global.document = { documentElement: { classList } };
  };
  const block = (editMode) => ({
    closest: () => ({ classList: { contains: () => editMode } }),
    classList: { contains: () => false },
  });
  it('is true for a form rendered for editing (edit-mode)', () => {
    setPage([], 'preview');
    assert.equal(inEditor(block(true)), true);
  });
  it('is false in the editor\'s preview, even while the page keeps adobe-ue-edit', () => {
    setPage(['adobe-ue-edit'], 'preview');
    assert.equal(inEditor(block(false)), false);
  });
  it('follows the editor\'s edit mode and the page class when no mode is set', () => {
    setPage([], 'edit');
    assert.equal(inEditor(block(false)), true);
    setPage(['adobe-ue-edit'], undefined);
    assert.equal(inEditor(block(false)), true);
    setPage([], undefined);
    assert.equal(inEditor(block(false)), false);
  });
  it('is false on the published page', () => {
    setPage([], undefined);
    assert.equal(inEditor(null), false);
    delete global.window;
    delete global.document;
  });
});
