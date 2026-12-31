/*
 * Unit tests of the Saved Entries rules of the form block (blocks/tcs-content/form/tcs-entries.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  entriesOf, entryReady, inSavedEntries, isFilled, minimumOf, minimumProblem, setEntries,
} from '../../../../blocks/tcs-content/form/tcs-entries.js';

describe('isFilled', () => {
  it('counts text, numbers and non-empty arrays', () => {
    assert.equal(isFilled('a'), true);
    assert.equal(isFilled(0), true);
    assert.equal(isFilled(['x']), true);
  });
  it('doesn\'t count empty values', () => {
    assert.equal(isFilled('  '), false);
    assert.equal(isFilled(null), false);
    assert.equal(isFilled(undefined), false);
    assert.equal(isFilled([]), false);
  });
});

describe('entryReady', () => {
  it('is ready when required fields are filled and none is invalid', () => {
    assert.equal(entryReady([{ required: true, value: 'Uni' }, { value: '' }]), true);
  });
  it('isn\'t ready with an empty required or an invalid field', () => {
    assert.equal(entryReady([{ required: true, value: '' }, { value: 'x' }]), false);
    assert.equal(entryReady([{ value: '11', valid: false }]), false);
  });
  it('isn\'t ready when nothing is filled in', () => {
    assert.equal(entryReady([{ value: '' }]), false);
    assert.equal(entryReady([]), false);
  });
});

describe('minimum', () => {
  it('reads Minimum entries (default 1, never below 0)', () => {
    assert.equal(minimumOf({ properties: { minEntries: '2' } }), 2);
    assert.equal(minimumOf({ properties: { minEntries: 0 } }), 0);
    assert.equal(minimumOf({ properties: { minEntries: -3 } }), 1);
    assert.equal(minimumOf({}), 1);
  });
  it('reports too few entries', () => {
    assert.deepEqual(minimumProblem(0, 1), { key: 'repeaterMinimum', count: 1 });
    assert.equal(minimumProblem(1, 1), null);
  });
});

describe('store', () => {
  it('keeps the entries of a panel', () => {
    const panel = {};
    assert.deepEqual(entriesOf(panel), []);
    setEntries(panel, [{ institution: 'Example University' }]);
    assert.deepEqual(entriesOf(panel), [{ institution: 'Example University' }]);
  });
  it('knows fields inside a Saved Entries panel', () => {
    assert.equal(inSavedEntries({ closest: () => ({}) }), true);
    assert.equal(inSavedEntries({ closest: () => null }), false);
    assert.equal(inSavedEntries(null), false);
  });
});
