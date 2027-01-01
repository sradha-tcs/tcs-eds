/*
 * Unit tests of the Date Range rules and the calendar grid of the form block
 * (blocks/tcs-content/form/tcs-dates.js, tcs-calendar.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateKind, dateProblem, dateValueOf, minDateFor, nextDay, parseISODate, toISODate,
} from '../../../../blocks/tcs-content/form/tcs-dates.js';
import { isAvailable, monthGrid } from '../../../../blocks/tcs-content/form/tcs-calendar.js';

const TODAY = '2027-01-15';

describe('ISO dates', () => {
  it('formats and parses local dates', () => {
    assert.equal(toISODate(new Date(2027, 0, 5)), '2027-01-05');
    assert.equal(toISODate(parseISODate('2027-02-28')), '2027-02-28');
  });
  it('refuses impossible or malformed values', () => {
    assert.equal(parseISODate('2027-02-30'), null);
    assert.equal(parseISODate('15/01/2027'), null);
    assert.equal(parseISODate(''), null);
    assert.equal(parseISODate(undefined), null);
  });
  it('gives the next day across months and years', () => {
    assert.equal(nextDay('2027-01-31'), '2027-02-01');
    assert.equal(nextDay('2027-12-31'), '2028-01-01');
    assert.equal(nextDay('nope'), '');
  });
});

describe('Date Range limits', () => {
  it('a Start date starts today', () => {
    assert.equal(minDateFor('start', '', TODAY), TODAY);
  });
  it('an End date starts the day after its Start date', () => {
    assert.equal(minDateFor('end', '2027-02-01', TODAY), '2027-02-02');
  });
  it('an End date without a (future) Start date starts today', () => {
    assert.equal(minDateFor('end', '', TODAY), TODAY);
    assert.equal(minDateFor('end', '2026-12-01', TODAY), TODAY);
  });
  it('reports past and not-after-start dates', () => {
    assert.equal(dateProblem('start', '2027-01-14', '', TODAY), 'dateNotPast');
    assert.equal(dateProblem('start', TODAY, '', TODAY), null);
    assert.equal(dateProblem('end', '2027-02-01', '2027-02-01', TODAY), 'dateAfterStart');
    assert.equal(dateProblem('end', '2027-02-02', '2027-02-01', TODAY), null);
    assert.equal(dateProblem('end', '2027-01-10', '', TODAY), 'dateNotPast');
  });
  it('leaves empty values to the forms runtime', () => {
    assert.equal(dateProblem('start', '', '', TODAY), null);
  });
});

describe('field helpers', () => {
  it('reads the edit-value of a display-formatted input', () => {
    const attrs = { 'edit-value': '2027-03-01' };
    const input = {
      value: '3/1/27',
      hasAttribute: (name) => name in attrs,
      getAttribute: (name) => attrs[name],
    };
    assert.equal(dateValueOf(input), '2027-03-01');
    assert.equal(dateValueOf({ value: '2027-03-02', hasAttribute: () => false }), '2027-03-02');
    assert.equal(dateValueOf(null), '');
  });
  it('knows the Date type of a Date Input', () => {
    assert.equal(dateKind({ fieldType: 'date-input' }), 'general');
    assert.equal(dateKind({ fieldType: 'date-input', properties: { dateType: 'general' } }), 'general');
    assert.equal(dateKind({ fieldType: 'date-input', properties: { dateType: 'start' } }), 'start');
    assert.equal(dateKind({ fieldType: 'date-input', dateType: 'end' }), 'end');
    assert.equal(dateKind({ fieldType: 'date-input', properties: { dateType: 'other' } }), 'general');
    assert.equal(dateKind({ fieldType: 'text-input' }), '');
  });
  it('reads fields authored with the former Date Range component', () => {
    assert.equal(dateKind({ fieldType: 'date-input', ':type': 'date-range', properties: { dateRange: 'end' } }), 'end');
    assert.equal(dateKind({ fieldType: 'date-input', ':type': 'date-range' }), 'start');
    assert.equal(dateKind({ properties: { 'fd:viewType': 'date-range', dateRange: 'start' } }), 'start');
    assert.equal(dateKind({ ':type': 'date-range', properties: { dateType: 'end', dateRange: 'start' } }), 'end');
  });
});

describe('calendar', () => {
  it('builds Monday-first weeks covering the month', () => {
    const weeks = monthGrid(2027, 1); // February 2027 starts on a Monday
    assert.equal(weeks[0][0].iso, '2027-02-01');
    assert.ok(weeks.every((week) => week.length === 7));
    const days = weeks.flat().filter((day) => day.inMonth);
    assert.equal(days.length, 28);
  });
  it('pads the first week with the previous month', () => {
    const [first] = monthGrid(2027, 0); // 1 January 2027 is a Friday
    assert.equal(first[0].iso, '2026-12-28');
    assert.equal(first[0].inMonth, false);
    assert.equal(first[4].iso, '2027-01-01');
  });
  it('checks the min / max limits', () => {
    assert.equal(isAvailable('2027-01-15', '2027-01-15', ''), true);
    assert.equal(isAvailable('2027-01-14', '2027-01-15', ''), false);
    assert.equal(isAvailable('2027-02-01', '', '2027-01-31'), false);
    assert.equal(isAvailable('2027-01-01', '', ''), true);
  });
});
