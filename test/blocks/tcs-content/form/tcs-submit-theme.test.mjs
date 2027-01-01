/*
 * Unit tests of the submit data and the TCS header rules of the form block
 * (blocks/tcs-content/form/tcs-submit.js, tcs-theme.js). Run: node --test test/
 * Only made-up data.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectData, formTitleOf, payloadOf, submitUrlOf, withoutHidden,
} from '../../../../blocks/tcs-content/form/tcs-submit.js';
import { isAemThankYouPage } from '../../../../blocks/tcs-content/form/tcs-utils.js';
import {
  backButtonEnabled, backHrefOf, homeOf, isComplete,
} from '../../../../blocks/tcs-content/form/tcs-theme.js';

describe('isAemThankYouPage', () => {
  it('finds AEM\'s own thank-you page, shown as a message instead', () => {
    assert.equal(isAemThankYouPage('/content/site/us/en/form/jcr:content/root/section/form.guideThankYouPage.html'), true);
    assert.equal(isAemThankYouPage('https://example.com/x/form.guideThankYouPage.html?wcmmode=disabled'), true);
  });
  it('keeps a Redirect URL to another page', () => {
    assert.equal(isAemThankYouPage('/en/thank-you'), false);
    assert.equal(isAemThankYouPage('/en/guideThankYouPage-info.html'), false);
    assert.equal(isAemThankYouPage(''), false);
    assert.equal(isAemThankYouPage(undefined), false);
  });
});

describe('formTitleOf', () => {
  it('prefers the Form Heading, then the form title', () => {
    assert.equal(formTitleOf({ title: 'af', properties: { formHeading: ' Partnerships ' } }), 'Partnerships');
    assert.equal(formTitleOf({ title: 'Internship' }), 'Internship');
    assert.equal(formTitleOf({ label: { value: 'Request' } }), 'Request');
    assert.equal(formTitleOf(undefined), '');
  });
});

describe('submitUrlOf', () => {
  it('accepts https URLs and site paths', () => {
    assert.equal(submitUrlOf({ properties: { submitUrl: 'https://api.example.com/forms' } }), 'https://api.example.com/forms');
    assert.equal(submitUrlOf({ properties: { submitUrl: '/drafts/form-submit' } }), '/drafts/form-submit');
  });
  it('ignores anything else', () => {
    assert.equal(submitUrlOf({ properties: { submitUrl: 'http://api.example.com' } }), '');
    assert.equal(submitUrlOf({ properties: { submitUrl: '//api.example.com' } }), '');
    assert.equal(submitUrlOf({ properties: { submitUrl: 'mailto:a@example.com' } }), '');
    assert.equal(submitUrlOf({}), '');
  });
});

describe('collectData', () => {
  it('collects bound, visible values and the Score units', () => {
    const data = collectData([
      { name: 'fullName', value: 'Alex Example', fieldType: 'text-input' },
      {
        name: 'score', value: '9.2', unit: 'CGPA', fieldType: 'number-input',
      },
      { name: 'consent', value: undefined, fieldType: 'checkbox' },
    ]);
    assert.deepEqual(data, {
      fullName: 'Alex Example', score: '9.2', scoreUnit: 'CGPA', consent: '',
    });
  });
  it('leaves out hidden, unbound, entry and static fields', () => {
    const data = collectData([
      { name: 'hidden', value: 'x', visible: false },
      { name: 'unbound', value: 'x', unbound: true },
      { name: 'institution', value: 'x', inEntries: true },
      { name: 'submit', value: 'x', fieldType: 'button' },
      { name: 'privacy', value: 'x', fieldType: 'plain-text' },
      { value: 'no name' },
    ]);
    assert.deepEqual(data, {});
  });
  it('removes fields Show only if hides', () => {
    assert.deepEqual(withoutHidden({ a: 1, b: 2 }, ['b']), { a: 1 });
  });
  it('builds the request body', () => {
    assert.deepEqual(payloadOf('Partnerships', { a: 1 }), { formTitle: 'Partnerships', data: { a: 1 } });
  });
});

describe('Back button', () => {
  it('is enabled by default and follows Back button', () => {
    assert.equal(backButtonEnabled({}), true);
    assert.equal(backButtonEnabled({ backButtonOption: 'Disabled' }), false);
    assert.equal(backButtonEnabled({ backButtonOption: 'enabled', backButton: 'off' }), true);
  });
  it('reads the earlier on / off property', () => {
    assert.equal(backButtonEnabled({ backButton: 'off' }), false);
    assert.equal(backButtonEnabled({ backButton: true }), true);
  });
  it('goes to the Back URL, else the home page of the locale', () => {
    assert.equal(backHrefOf({ backUrl: '/content/tcs/us/en/careers.html' }, '/en/apply'), '/en/careers');
    // eslint-disable-next-line no-script-url
    assert.equal(backHrefOf({ backUrl: 'javascript:void(0)' }, '/en/apply'), '/en/');
    assert.equal(backHrefOf({}, '/drafts/form'), '/');
  });
  it('knows the home page of a path', () => {
    assert.equal(homeOf('/en-us/forms/request'), '/en-us/');
    assert.equal(homeOf('/language-masters/en/forms'), '/language-masters/en/');
    assert.equal(homeOf('/drafts/form'), '/');
    assert.equal(homeOf(), '/');
  });
});

describe('isComplete', () => {
  it('is complete when every required field is filled in', () => {
    const fields = [{ required: true, filled: true }, { required: false, filled: false }];
    assert.equal(isComplete(fields), true);
    assert.equal(isComplete([{ required: true, filled: false }]), false);
    assert.equal(isComplete([]), true);
  });
});
