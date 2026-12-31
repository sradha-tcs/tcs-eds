import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, iconOf, isUnderlined, linkClasses, normalizeConfig, opensInModal, settingOf,
} from '../../../../blocks/tcs-proxy/proxy-button/proxy-button-config.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'));
const ORIGIN = 'https://main--tcs-eds--sradha-tcs.aem.page';

describe('Proxy Button model', () => {
  it('matches the spreadsheet fields and options', () => {
    const model = readJson('blocks/tcs-proxy/proxy-button/proxy-button.model.json');
    assert.equal(model.definitions[0].id, 'proxy-button');
    // a key-value block: Adobe's button resource would drop every TCS field
    const { page } = model.definitions[0].plugins.xwalk;
    assert.equal(page.resourceType, 'core/franklin/components/block/v1/block');
    assert.equal(page.template.name, 'Proxy Button');
    assert.equal(page.template.model, 'proxy-button');
    assert.equal(page.template['key-value'], true);
    const { fields } = model.models.find((entry) => entry.id === 'proxy-button');
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'link', 'linkText', 'linkTitle', 'linkTarget', 'styleTab', 'linkView',
      'linkStyle', 'linkIcon', 'linkAlignment', 'textDecoration',
    ]);
    const field = (name) => fields.find((entry) => entry.name === name);
    // a standalone TCS block: own fields, stored under Adobe's button property names
    assert.equal(field('link').component, 'aem-content');
    assert.equal(field('linkText').component, 'text');
    assert.equal(field('linkTitle').component, 'text');
    assert.ok(!JSON.stringify(model).includes('models/_button.json'), 'references Adobe\'s button file');
    assert.equal(field('linkTarget').value, 'default');
    assert.deepEqual(field('linkTarget').options.map((option) => option.value), ['default', 'newWindow', 'modal']);
    assert.equal(field('linkView').value, 'button');
    assert.equal(field('linkStyle').value, 'primary');
    assert.equal(field('linkIcon').value, 'arrow-right');
    assert.equal(field('linkAlignment').value, 'left');
    assert.equal(field('textDecoration').value, 'none');
    assert.ok(fields.some((entry) => entry['...']?.includes('_additional-properties.json')));
    // tabs as in the spreadsheet: Content, Style, then Additional properties
    assert.deepEqual(fields.filter((entry) => entry.component === 'tab').map((entry) => entry.label), ['Content', 'Style']);
    assert.equal(fields[0].name, 'contentTab');
  });

  it('offers Proxy Button instead of CTA Button in governed containers', () => {
    const governance = readJson('blocks/tcs-proxy/shared/component-governance.json');
    ['section', 'columns-container'].forEach((id) => {
      assert.ok(governance.containers[id].components.includes('proxy-button'), id);
      assert.ok(!governance.containers[id].components.includes('cta-button'), id);
    });
  });
});

describe('Proxy Button settings', () => {
  it('normalizes defaults and spreadsheet options', () => {
    assert.deepEqual(normalizeConfig({}), { config: { ...DEFAULTS }, warnings: [] });
    assert.equal(normalizeConfig({ linkTarget: 'New Window' }).config.linkTarget, 'newWindow');
    assert.equal(normalizeConfig({ linkView: 'Icon' }).config.linkView, 'icon');
    assert.equal(normalizeConfig({ textDecoration: 'Underline' }).config.textDecoration, 'underline');
  });

  it('maps spreadsheet row names', () => {
    assert.equal(settingOf('Button Type'), 'linkTarget');
    assert.equal(settingOf('linkType'), 'linkTarget');
    assert.equal(settingOf('linkTarget'), 'linkTarget');
    assert.equal(settingOf('Link View'), 'linkView');
    assert.equal(settingOf('Text Decoration'), 'textDecoration');
  });

  it('creates view classes and icons', () => {
    assert.deepEqual(linkClasses({ linkView: 'button', linkStyle: 'secondary' }), ['button', 'secondary']);
    assert.deepEqual(linkClasses({ linkView: 'icon', linkStyle: 'tertiary' }), ['button', 'tertiary', 'proxy-button-icon-only']);
    assert.deepEqual(linkClasses({ linkView: 'link', linkStyle: 'primary' }), ['proxy-button-link']);
    assert.equal(iconOf({ linkView: 'button', linkIcon: 'search' }), 'arrow-right');
    assert.equal(iconOf({ linkView: 'icon', linkIcon: 'search' }), 'search');
    assert.equal(iconOf({ linkView: 'link', linkIcon: 'search' }), 'chevron-right');
  });

  it('handles underline and modal options', () => {
    assert.equal(isUnderlined({ textDecoration: 'underline' }), true);
    assert.equal(isUnderlined({ textDecoration: 'none' }), false);
    assert.equal(opensInModal('/en/modal/contact', ORIGIN), true);
    assert.equal(opensInModal('https://www.example.com/', ORIGIN), false);
  });
});
