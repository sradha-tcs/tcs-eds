/*
 * Unit tests of Show only if dropdown value equals (blocks/tcs-content/form/tcs-conditions.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  conditionOf, matches, resolveShown, sharedSpan, spanOf,
} from '../../../../blocks/tcs-content/form/tcs-conditions.js';

describe('conditionOf', () => {
  it('reads dependsOn from the custom properties or the field', () => {
    assert.equal(conditionOf({ properties: { dependsOn: ' Others ' } }), 'Others');
    assert.equal(conditionOf({ dependsOn: 'Yes' }), 'Yes');
    assert.equal(conditionOf({}), '');
    assert.equal(conditionOf(undefined), '');
  });
  it('reads showWhen for Contact Cards only', () => {
    assert.equal(conditionOf({ ':type': 'contact-card', properties: { showWhen: 'Americas' } }), 'Americas');
    assert.equal(conditionOf({ ':type': 'text-input', properties: { showWhen: 'Americas' } }), '');
  });
});

describe('matches', () => {
  it('compares option values and texts, case-insensitive', () => {
    assert.equal(matches('others', { values: ['oth'], texts: ['Others'] }), true);
    assert.equal(matches('OTH', { values: ['oth'], texts: ['Others'] }), true);
    assert.equal(matches('Finance', { values: ['oth'], texts: ['Others'] }), false);
    assert.equal(matches('Finance', {}), false);
  });
  it('an empty condition always matches', () => {
    assert.equal(matches('', { values: [] }), true);
  });
});

describe('resolveShown', () => {
  const controllers = [
    { id: 'industry', values: ['others'], texts: ['Others'] },
    { id: 'other', values: ['x'], texts: ['X'] },
  ];
  it('shows the fields a controller matches', () => {
    const shown = resolveShown([{ id: 'other', condition: 'Others' }, { id: 'nope', condition: 'Finance' }], controllers);
    assert.deepEqual([...shown], ['other']);
  });
  it('chains: a field is shown only when its controller is shown', () => {
    const conditionals = [{ id: 'other', condition: 'Others' }, { id: 'deep', condition: 'X' }];
    assert.deepEqual([...resolveShown(conditionals, controllers)].sort(), ['deep', 'other']);
    const hiddenController = [{ id: 'industry', values: ['finance'], texts: ['Finance'] }, controllers[1]];
    assert.deepEqual([...resolveShown(conditionals, hiddenController)], []);
  });
  it('a field never shows itself', () => {
    assert.deepEqual([...resolveShown([{ id: 'other', condition: 'X' }], [controllers[1]])], []);
  });
});

describe('shared rows', () => {
  it('keeps the dropdown span when both fit', () => {
    assert.equal(sharedSpan(6, 6), 6);
    assert.equal(sharedSpan(4, 8), 4);
  });
  it('narrows the dropdown so both fit, never below 1', () => {
    assert.equal(sharedSpan(12, 6), 6);
    assert.equal(sharedSpan(12, 11), 1);
  });
  it('doesn\'t share with a full-width field', () => {
    assert.equal(sharedSpan(6, 12), null);
  });
  it('reads the col-N span of a class list', () => {
    assert.equal(spanOf('field-wrapper col-6'), 6);
    assert.equal(spanOf('field-wrapper'), 12);
    assert.equal(spanOf('col-60x'), 12);
  });
});
