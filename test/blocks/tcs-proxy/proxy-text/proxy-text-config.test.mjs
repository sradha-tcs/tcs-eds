import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, MAX_WORD_DELAY_MS, WORD_STAGGER_MS, colorOfLink, isSpace, normalizeConfig,
  settingOfValue, splitWords, wordDelay,
} from '../../../../blocks/tcs-proxy/proxy-text/proxy-text-config.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'));
const model = readJson('blocks/tcs-proxy/proxy-text/proxy-text.model.json');
const { fields } = model.models.find((entry) => entry.id === 'proxy-text');
const field = (name) => fields.find((entry) => entry.name === name);
const values = (name) => field(name).options.map((option) => option.value);

describe('Proxy Text model', () => {
  it('is a block with the rich-text filter, so its options reach the page', () => {
    const { page } = model.definitions[0].plugins.xwalk;
    assert.equal(model.definitions[0].id, 'proxy-text');
    assert.equal(page.resourceType, 'core/franklin/components/block/v1/block');
    // key-value: the script reads the settings by name (without it AEM renders bare values)
    assert.deepEqual(page.template, {
      name: 'Proxy Text', model: 'proxy-text', filter: 'proxy-text', 'key-value': true,
    });
  });

  it('has the spreadsheet tabs and fields in order', () => {
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'text', 'styleTab', 'textAnimation', 'maxTextContentWidth', 'textColor',
    ]);
    assert.equal(field('text').component, 'richtext');
    assert.equal(field('textAnimation').component, 'boolean');
    assert.equal(field('textAnimation').value, false);
    assert.ok(fields.some((entry) => entry['...']?.includes('_additional-properties.json')));
  });

  it('offers the spreadsheet widths', () => {
    assert.deepEqual(values('maxTextContentWidth'), ['', 'space-right-block-25']);
    assert.equal(field('maxTextContentWidth').value, '');
  });

  it('offers the spreadsheet text colours', () => {
    assert.deepEqual(values('textColor'), ['', 'black', 'grey-600', 'white', 'grey-200']);
    assert.equal(field('textColor').value, '');
  });

  it('enables only rich-text tools whose formatting reaches the page', () => {
    const { rte, components } = model.filters.find((entry) => entry.id === 'proxy-text');
    assert.deepEqual(components, []);
    assert.deepEqual(rte.toolbar.format, ['bold', 'italic', 'underline', 'strike', 'code_inline']);
    assert.deepEqual(rte.toolbar.blocks, ['paragraph', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
    assert.ok(rte.toolbar.insert.includes('image'));
    assert.ok(!Object.values(rte.toolbar).flat().includes('text_color'));
  });

  it('is offered in sections and columns', () => {
    const governance = readJson('blocks/tcs-proxy/shared/component-governance.json');
    ['section', 'columns-container'].forEach((id) => {
      assert.ok(governance.containers[id].components.includes('proxy-text'), id);
    });
  });
});

describe('Proxy Text word animation', () => {
  it('normalizes the exact workbook settings', () => {
    assert.deepEqual(normalizeConfig({}), { config: { ...DEFAULTS }, warnings: [] });
    assert.equal(normalizeConfig({ textAnimation: 'Yes' }).config.textAnimation, true);
    assert.equal(normalizeConfig({ textAnimation: 'No' }).config.textAnimation, false);
    assert.equal(normalizeConfig({ maxTextContentWidth: 'Right Space (30%)' }).config.maxTextContentWidth, 'space-right-block-25');
  });
  it('reads bare values of blocks rendered without key-value', () => {
    assert.equal(settingOfValue('true'), 'textAnimation');
    assert.equal(settingOfValue('false'), 'textAnimation');
    assert.equal(settingOfValue('space-right-block-25'), 'maxTextContentWidth');
    assert.equal(settingOfValue(''), undefined);
    assert.equal(settingOfValue('Some text'), undefined);
  });

  it('normalizes Text Colour values and labels', () => {
    assert.equal(normalizeConfig({ textColor: 'grey-600' }).config.textColor, 'grey-600');
    assert.equal(normalizeConfig({ textColor: 'Grey 200 (#CDCDCD)' }).config.textColor, 'grey-200');
    assert.equal(normalizeConfig({ textColor: '' }).config.textColor, '');
    assert.equal(normalizeConfig({ textColor: 'pink' }).warnings.length, 1);
    assert.equal(settingOfValue('white'), 'textColor');
  });

  it('reads colour links on this page only', () => {
    const page = 'https://main--tcs-eds--sradha-tcs.aem.page/en/about';
    assert.equal(colorOfLink('#grey-600', page), 'grey-600');
    assert.equal(colorOfLink('#Black', page), 'black');
    assert.equal(colorOfLink('/en/about#white', page), 'white');
    assert.equal(colorOfLink('https://main--tcs-eds--sradha-tcs.aem.page/en/about#grey-200', page), 'grey-200');
    assert.equal(colorOfLink('/en/other#grey-600', page), undefined);
    assert.equal(colorOfLink('https://www.example.com/en/about#black', page), undefined);
    assert.equal(colorOfLink('#anchor-our-services', page), undefined);
    assert.equal(colorOfLink('/en/about', page), undefined);
  });

  it('splits words and keeps the whitespace between them', () => {
    assert.deepEqual(splitWords('From client  partnerships'), ['From', ' ', 'client', '  ', 'partnerships']);
    assert.equal(splitWords(' a b ').join(''), ' a b ');
    assert.deepEqual(splitWords(''), []);
    assert.equal(isSpace('  '), true);
    assert.equal(isSpace('TCS'), false);
  });

  it('staggers words and caps the delay', () => {
    assert.equal(wordDelay(0), 0);
    assert.equal(wordDelay(2), 2 * WORD_STAGGER_MS);
    assert.equal(wordDelay(10_000), MAX_WORD_DELAY_MS);
    assert.equal(wordDelay(-1), 0);
  });
});
