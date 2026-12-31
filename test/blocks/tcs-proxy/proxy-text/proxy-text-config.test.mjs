import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, MAX_WORD_DELAY_MS, PALETTE, WORD_STAGGER_MS, colorOfLink, isSpace, normalizeConfig,
  paletteOfKey, palettePosition,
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

  it('is a standalone TCS block that references no Adobe file', () => {
    assert.equal(model.definitions[0].title, 'Proxy Text');
    assert.ok(!JSON.stringify(model).includes('models/_text.json'), 'references Adobe\'s text file');
    assert.deepEqual(model.models.map((entry) => entry.id), ['proxy-text']);
  });

  it('has the spreadsheet tabs and fields in order', () => {
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'text', 'styleTab', 'textAnimation', 'maxTextContentWidth', 'textStyle',
      'textColor', 'textAlignment',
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

  it('offers the spreadsheet font types and alignments', () => {
    assert.deepEqual(values('textStyle'), ['', 'display-1', 'display-2', 'display-3', 'body-1', 'body-2',
      'body-3', 'label-1']);
    assert.deepEqual(values('textAlignment'), ['', 'center', 'right']);
    assert.equal(field('textStyle').value, '');
    assert.equal(field('textAlignment').value, '');
  });

  it('offers the spreadsheet text colours', () => {
    assert.deepEqual(values('textColor'), ['', 'black', 'grey-600', 'white', 'grey-200']);
    assert.equal(field('textColor').value, '');
  });

  it('has no colour menu in the rich-text toolbar (the page palette colours words)', () => {
    const { rte, components } = model.filters.find((entry) => entry.id === 'proxy-text');
    assert.deepEqual(components, []);
    assert.deepEqual(rte.toolbar.format, ['bold', 'italic', 'underline', 'strike', 'code_inline']);
    assert.deepEqual(rte.toolbar.blocks, ['paragraph', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
    assert.ok(rte.toolbar.insert.includes('image'));
    assert.ok(rte.toolbar.insert.includes('link'), 'colour links need the link action');
    assert.equal(rte.toolbar.advanced, undefined);
    assert.ok(!rte.toolbar.sections.includes('advanced'));
    assert.equal(rte.actions, undefined);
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

  it('normalizes Text Style and Alignment', () => {
    assert.equal(normalizeConfig({ textStyle: 'Display 3' }).config.textStyle, 'display-3');
    assert.equal(normalizeConfig({ textStyle: 'label-1' }).config.textStyle, 'label-1');
    assert.equal(normalizeConfig({ textStyle: 'Display 9' }).warnings.length, 1);
    assert.equal(normalizeConfig({ textAlignment: 'Center' }).config.textAlignment, 'center');
    assert.equal(normalizeConfig({ textAlignment: 'left' }).config.textAlignment, '');
    assert.deepEqual(normalizeConfig({ textAlignment: 'left' }).warnings, []);
    assert.equal(settingOfValue('body-2'), 'textStyle');
    assert.equal(settingOfValue('right'), 'textAlignment');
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

describe('Proxy Text colour palette', () => {
  const key = (code, extra = {}) => ({
    altKey: true, shiftKey: true, ctrlKey: false, metaKey: false, code, ...extra,
  });

  it('offers the four TCS colours, then Remove colour', () => {
    assert.deepEqual(PALETTE.map((entry) => entry.color), ['black', 'grey-600', 'white', 'grey-200', '']);
    // every colour it writes is one colour links understand
    PALETTE.filter((entry) => entry.color).forEach((entry) => {
      assert.equal(colorOfLink(`#${entry.color}`, 'https://example.com/en/page'), entry.color);
    });
  });

  it('maps Alt+Shift+digit (any layout) to a palette entry', () => {
    assert.equal(paletteOfKey(key('Digit2')).color, 'grey-600');
    assert.equal(paletteOfKey(key('Numpad1')).color, 'black');
    assert.equal(paletteOfKey(key('Digit0')).color, '');
    assert.equal(paletteOfKey(key('Digit5')), undefined);
    assert.equal(paletteOfKey(key('KeyA')), undefined);
    assert.equal(paletteOfKey(key('Digit2', { ctrlKey: true })), undefined);
    assert.equal(paletteOfKey(key('Digit2', { shiftKey: false })), undefined);
    assert.equal(paletteOfKey(undefined), undefined);
  });

  it('sits above the words, below them at the top, and inside the window', () => {
    const size = { width: 200, height: 60 };
    const viewport = { width: 1000, height: 800 };
    const words = (top, left, width = 100) => ({
      top, bottom: top + 20, left, width,
    });
    assert.deepEqual(palettePosition(words(400, 400), size, viewport), { top: 332, left: 350 });
    assert.deepEqual(palettePosition(words(20, 400), size, viewport), { top: 48, left: 350 });
    assert.deepEqual(palettePosition(words(400, 0, 20), size, viewport), { top: 332, left: 8 });
    assert.deepEqual(palettePosition(words(400, 980, 20), size, viewport), { top: 332, left: 792 });
  });
});
