/*
 * Unit tests of the CTA Button settings and its authoring model
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, iconOf, isUnderlined, linkClasses, normalizeConfig, opensInModal, settingOf,
} from '../../../../blocks/tcs-content/cta-button/cta-button-config.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'));
const ORIGIN = 'https://main--tcs-eds--sradha-tcs.aem.page';

describe('model', () => {
  const model = readJson('blocks/tcs-content/cta-button/_cta-button.json');
  const { fields } = model.models[0];
  const field = (name) => fields.find((entry) => entry.name === name);

  it('fields in the spreadsheet order (linkTarget stands for Button Type)', () => {
    assert.equal(model.definitions[0].id, 'cta-button');
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'link', 'linkText', 'linkTitle', 'linkTarget',
      'styleTab', 'linkView', 'linkStyle', 'linkIcon', 'linkAlignment', 'textDecoration',
    ]);
    assert.ok(fields.some((entry) => entry['...']?.includes('_additional-properties.json')));
  });

  it('defaults and field visibility as in the spreadsheet', () => {
    assert.equal(field('linkView').value, 'button');
    assert.equal(field('linkStyle').value, 'primary');
    assert.equal(field('linkIcon').value, 'arrow-right');
    assert.equal(field('linkAlignment').value, 'left');
    assert.deepEqual(field('linkStyle').condition, { '!==': [{ var: 'linkView' }, 'link'] });
    assert.deepEqual(field('linkIcon').condition, { '===': [{ var: 'linkView' }, 'icon'] });
    assert.deepEqual(field('linkTarget').options.map((option) => option.value), ['default', 'newWindow', 'modal']);
    assert.equal(field('linkTarget').value, 'default');
    assert.equal(field('linkTarget').options[0].name, 'Default');
  });

  it('replaces Proxy Button in the section and Columns Container menus', () => {
    const filters = readJson('component-filters.json');
    ['section', 'columns-container'].forEach((id) => {
      const { components } = filters.find((filter) => filter.id === id);
      assert.ok(components.includes('cta-button'), id);
      assert.ok(!components.includes('proxy-button'), id);
    });
    const baseline = readJson('blocks/tcs-proxy/proxy-section/upstream-baseline.json');
    assert.ok(baseline.filterExclusions.button);
  });
});

describe('settings', () => {
  it('row keys match whatever the case, and the spreadsheet names', () => {
    assert.equal(settingOf('Link Text'), 'linkText');
    assert.equal(settingOf('buttonType'), 'linkTarget');
    assert.equal(settingOf('linkType'), 'linkTarget');
    assert.equal(settingOf('buttonView'), 'linkView');
    assert.equal(settingOf('classes_anchor'), undefined);
  });

  it('empty block: the defaults', () => {
    assert.deepEqual(normalizeConfig({}), { config: { ...DEFAULTS }, warnings: [] });
  });

  it('options match without case or separators; unknown ones fall back with a warning', () => {
    assert.equal(normalizeConfig({ linkTarget: 'New Window' }).config.linkTarget, 'newWindow');
    assert.equal(normalizeConfig({ linkTarget: '' }).config.linkTarget, 'default');
    assert.equal(normalizeConfig({ linkTarget: 'Default' }).config.linkTarget, 'default');
    assert.equal(normalizeConfig({ linkIcon: 'Chevron Down' }).config.linkIcon, 'chevron-down');
    const { config, warnings } = normalizeConfig({ linkView: 'banner', linkStyle: 'loud' });
    assert.equal(config.linkView, 'button');
    assert.equal(config.linkStyle, 'primary');
    assert.equal(warnings.length, 2);
  });

  it('classes and icons per view', () => {
    assert.deepEqual(linkClasses({ linkView: 'button', linkStyle: 'secondary' }), ['button', 'secondary']);
    assert.deepEqual(linkClasses({ linkView: 'icon', linkStyle: 'tertiary' }), ['button', 'tertiary', 'cta-button-icon-only']);
    assert.deepEqual(linkClasses({ linkView: 'link', linkStyle: 'primary' }), ['cta-button-link']);
    assert.equal(iconOf({ linkView: 'button', linkIcon: 'search' }), 'arrow-right');
    assert.equal(iconOf({ linkView: 'icon', linkIcon: 'search' }), 'search');
    assert.equal(iconOf({ linkView: 'link', linkIcon: 'search' }), 'chevron-right');
  });

  it('underline: links by default (Figma), buttons only when chosen, never with None', () => {
    assert.equal(isUnderlined({ linkView: 'link', textDecoration: '' }), true);
    assert.equal(isUnderlined({ linkView: 'button', textDecoration: '' }), false);
    assert.equal(isUnderlined({ linkView: 'button', textDecoration: 'underline' }), true);
    assert.equal(isUnderlined({ linkView: 'link', textDecoration: 'none' }), false);
    assert.equal(normalizeConfig({ textDecoration: 'None' }).config.textDecoration, 'none');
  });

  it('modal only for pages of this site', () => {
    assert.equal(opensInModal('/en/modal/contact', ORIGIN), true);
    assert.equal(opensInModal(`${ORIGIN}/en/about`, ORIGIN), true);
    assert.equal(opensInModal('https://www.example.com/', ORIGIN), false);
    assert.equal(opensInModal('mailto:info@example.com', ORIGIN), false);
  });
});
