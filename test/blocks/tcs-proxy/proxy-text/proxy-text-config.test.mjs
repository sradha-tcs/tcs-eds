import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_WORD_DELAY_MS, WORD_STAGGER_MS, isSpace, splitWords, wordDelay,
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
    assert.deepEqual(page.template, { name: 'Proxy Text', model: 'proxy-text', filter: 'proxy-text' });
  });

  it('has the spreadsheet tabs and fields in order', () => {
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'text', 'styleTab', 'classes_text-animation', 'classes_maxTextContentWidth',
      'classes_textStyle', 'classes_textColor', 'classes_textAlignment',
    ]);
    assert.equal(field('text').component, 'richtext');
    assert.equal(field('classes_text-animation').component, 'boolean');
    assert.equal(field('classes_text-animation').value, false);
    assert.ok(fields.some((entry) => entry['...']?.includes('_additional-properties.json')));
  });

  it('offers the spreadsheet widths, type styles and colours', () => {
    assert.deepEqual(values('classes_maxTextContentWidth'), ['text-width-full', 'space-right-block-25']);
    assert.deepEqual(values('classes_textStyle'), ['text-style-default', 'text-display-1', 'text-display-2',
      'text-display-3', 'text-body-1', 'text-body-2', 'text-body-3', 'text-label-1']);
    assert.deepEqual(values('classes_textColor'), ['text-color-default', 'text-color-black',
      'text-color-grey-600', 'text-color-white', 'text-color-grey-200']);
    assert.deepEqual(values('classes_textAlignment'), ['text-align-left', 'text-align-center', 'text-align-right']);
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
