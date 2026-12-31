/*
 * Unit tests of the Score rules of the form block (blocks/tcs-content/form/tcs-score.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_UNITS, formatScore, rangeOf, scoreProblem, unitKey, unitsOf,
} from '../../../../blocks/tcs-content/form/tcs-score.js';

describe('units', () => {
  it('splits authored units, without empty or repeated ones', () => {
    assert.deepEqual(unitsOf(' CGPA, percentage ,, cgpa'), ['CGPA', 'percentage']);
  });
  it('falls back to the default units', () => {
    assert.deepEqual(unitsOf(''), unitsOf(DEFAULT_UNITS));
    assert.deepEqual(unitsOf(undefined), ['CGPA', 'Percentage']);
  });
  it('knows the CGPA and Percentage ranges only', () => {
    assert.deepEqual(rangeOf('cgpa'), { min: 0, max: 10, message: 'fieldCgpa' });
    assert.equal(rangeOf(' Percentage ').max, 100);
    assert.equal(rangeOf('GPA'), null);
  });
});

describe('scoreProblem', () => {
  it('accepts values in range', () => {
    assert.equal(scoreProblem('9.2', 'CGPA'), null);
    assert.equal(scoreProblem(0, 'CGPA'), null);
    assert.equal(scoreProblem('100', 'Percentage'), null);
  });
  it('reports values out of range or not numbers', () => {
    assert.equal(scoreProblem('10.1', 'CGPA'), 'fieldCgpa');
    assert.equal(scoreProblem('-1', 'Percentage'), 'fieldPercentage');
    assert.equal(scoreProblem('abc', 'CGPA'), 'fieldCgpa');
  });
  it('leaves empty values and unknown units alone', () => {
    assert.equal(scoreProblem('', 'CGPA'), null);
    assert.equal(scoreProblem(null, 'CGPA'), null);
    assert.equal(scoreProblem('400', 'GPA'), null);
  });
});

describe('formatting', () => {
  it('formats a score with its unit', () => {
    assert.equal(formatScore('93.1', 'Percentage'), '93.1%');
    assert.equal(formatScore('9.2', 'cgpa'), '9.2 CGPA');
    assert.equal(formatScore('7', ''), '7');
    assert.equal(formatScore('', 'CGPA'), '');
  });
  it('names the unit key {Name}Unit', () => {
    assert.equal(unitKey('score'), 'scoreUnit');
  });
});
