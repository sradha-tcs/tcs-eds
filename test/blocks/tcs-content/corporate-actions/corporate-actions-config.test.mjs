import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_ITEMS_PER_PAGE,
  VISIBLE_YEARS,
  compareNewestFirst,
  formatDate,
  headingTag,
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

  it('reads Items per page, with 10 (tcs.com) as the default', () => {
    assert.equal(DEFAULT_ITEMS_PER_PAGE, 10);
    assert.equal(normalizeItemsPerPage('15'), 15);
    assert.equal(normalizeItemsPerPage('All'), 0);
    assert.equal(normalizeItemsPerPage(''), 10);
    assert.equal(normalizeItemsPerPage('7'), 10);
  });

  it('shows the first 5 years before More, as on tcs.com', () => {
    assert.equal(VISIBLE_YEARS, 5);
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

  it('formats dates as in Figma, in the page language', () => {
    assert.equal(formatDate({ year: 2026, month: 8, day: 17 }, 'en'), '17 Aug 2026');
    assert.equal(formatDate({ year: 2026, month: 1, day: 5 }, 'en-US'), '05 Jan 2026');
    assert.equal(formatDate({ year: 2026, month: 2, day: 1 }, 'not a locale!'), '01 Feb 2026');
  });

  it('sorts newest first; an item without a date counts as the start of its year', () => {
    const items = [
      { year: '2024', date: { year: 2024, month: 3, day: 1 } },
      { year: '2025', date: null },
      { year: '2025', date: { year: 2025, month: 7, day: 9 } },
      { year: '2024', date: { year: 2024, month: 3, day: 20 } },
      { year: '2026', date: null },
    ];
    const order = items.sort(compareNewestFirst).map((item) => item.date?.day ?? item.year);
    assert.deepEqual(order, ['2026', 9, '2025', 20, 1]);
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

  it('defaults new blocks to the Figma design and the tcs.com page size', () => {
    const fields = fieldsOf('corporate-actions');
    const field = (name) => fields.find((entry) => entry.name === name);
    assert.equal(field('titleType').value, 'heading1');
    assert.equal(field('itemsPerPage').value, '10');
    assert.deepEqual(field('itemsPerPage').options.map((option) => option.value), ['10', '15', '20', '25', 'all']);
    [
      'applyFiltersLabel', 'moreLabel', 'lessLabel', 'removeFilterLabel', 'resultLabel', 'resultsLabel',
      'noResultsLabel', 'newTabLabel', 'previousLabel', 'nextLabel', 'paginationLabel',
    ].forEach((name) => assert.ok(field(name), name));
  });
});
