import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_ITEMS_PER_PAGE,
  formatDate,
  headingTag,
  monthName,
  normalizeItemsPerPage,
  normalizeKey,
  normalizeTitleType,
  pageWindow,
  parseDate,
} from '../../../../blocks/tcs-content/corporate-actions/corporate-actions-config.js';

const model = JSON.parse(readFileSync(new URL('../../../../blocks/tcs-content/corporate-actions/_corporate-actions.json', import.meta.url), 'utf8'));
const fieldsOf = (id) => model.models.find((entry) => entry.id === id).fields;

describe('corporate actions configuration', () => {
  it('normalizes authored property names', () => {
    assert.equal(normalizeKey('Clear Filters Label'), 'clearfilterslabel');
    assert.equal(normalizeKey('PDF DAM Path'), 'pdfdampath');
  });

  it('keeps approved title types and falls back to h2', () => {
    assert.equal(normalizeTitleType('h4'), 'h4');
    assert.equal(normalizeTitleType('display2'), 'display2');
    assert.equal(normalizeTitleType('heading1'), 'heading1');
    assert.equal(normalizeTitleType('script'), 'h2');
  });

  it('renders Heading 1, Display and Body styles as an h2', () => {
    assert.equal(headingTag('heading1'), 'h2');
    assert.equal(headingTag('display3'), 'h2');
    assert.equal(headingTag('h4'), 'h4');
  });

  it('reads Items per page, with 15 (Figma) as the default', () => {
    assert.equal(DEFAULT_ITEMS_PER_PAGE, 15);
    assert.equal(normalizeItemsPerPage('10'), 10);
    assert.equal(normalizeItemsPerPage('All'), 0);
    assert.equal(normalizeItemsPerPage(''), 15);
    assert.equal(normalizeItemsPerPage('7'), 15);
  });
});

describe('corporate actions dates', () => {
  it('reads the calendar date of ISO and other dates', () => {
    assert.deepEqual(parseDate('2026-08-17'), { year: 2026, month: 8, day: 17 });
    assert.deepEqual(parseDate('2026-08-17T00:00:00.000+05:30'), { year: 2026, month: 8, day: 17 });
    assert.deepEqual(parseDate('17 August 2026 UTC'), { year: 2026, month: 8, day: 17 });
    assert.equal(parseDate(''), null);
    assert.equal(parseDate('2026-13-01'), null);
    assert.equal(parseDate('soon'), null);
  });

  it('formats dates as in Figma and names months in the page language', () => {
    assert.equal(formatDate({ year: 2026, month: 8, day: 17 }, 'en'), '17 Aug 2026');
    assert.equal(formatDate({ year: 2026, month: 1, day: 5 }, 'en-US'), '05 Jan 2026');
    assert.equal(monthName(2, 'en'), 'February');
    assert.equal(monthName(2, 'not a locale!'), 'February');
  });
});

describe('corporate actions pagination', () => {
  it('shows every page up to 7, otherwise the ends and the current neighbours', () => {
    assert.deepEqual(pageWindow(1, 3), [1, 2, 3]);
    assert.deepEqual(pageWindow(1, 0), []);
    assert.deepEqual(pageWindow(1, 10), [1, 2, 'gap', 10]);
    assert.deepEqual(pageWindow(5, 10), [1, 'gap', 4, 5, 6, 'gap', 10]);
    assert.deepEqual(pageWindow(10, 10), [1, 'gap', 9, 10]);
  });
});

describe('corporate actions model', () => {
  it('adds an optional Date after the three existing item fields', () => {
    const fields = fieldsOf('corporate-actions-item');
    assert.deepEqual(fields.map((field) => field.name), ['year', 'title', 'pdf', 'date']);
    const date = fields.find((field) => field.name === 'date');
    assert.equal(date.component, 'date-time');
    assert.equal(date.required, undefined);
    assert.equal(fields.find((field) => field.name === 'year').required, false);
  });

  it('defaults new blocks to the Figma design', () => {
    const fields = fieldsOf('corporate-actions');
    const field = (name) => fields.find((entry) => entry.name === name);
    assert.equal(field('titleType').value, 'heading1');
    assert.equal(field('itemsPerPage').value, '15');
    assert.deepEqual(field('itemsPerPage').options.map((option) => option.value), ['10', '15', '20', '25', 'all']);
    ['previousLabel', 'nextLabel', 'paginationLabel'].forEach((name) => assert.ok(field(name)));
  });
});
