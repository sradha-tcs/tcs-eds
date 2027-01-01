import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeKey,
  normalizeTitleType,
} from '../../../../blocks/tcs-content/corporate-actions/corporate-actions-config.js';

describe('corporate actions configuration', () => {
  it('normalizes authored property names', () => {
    assert.equal(normalizeKey('Clear Filters Label'), 'clearfilterslabel');
    assert.equal(normalizeKey('PDF DAM Path'), 'pdfdampath');
  });

  it('keeps approved title types and falls back to h2', () => {
    assert.equal(normalizeTitleType('h4'), 'h4');
    assert.equal(normalizeTitleType('display2'), 'display2');
    assert.equal(normalizeTitleType('script'), 'h2');
  });
});
