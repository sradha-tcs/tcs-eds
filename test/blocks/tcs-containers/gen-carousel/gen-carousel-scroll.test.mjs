/*
 * Unit tests of the Gen Carousel Complete to Scroll helpers
 * (blocks/tcs-containers/gen-carousel/gen-carousel-scroll.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { slideScrollTop, stepIndex } from '../../../../blocks/tcs-containers/gen-carousel/gen-carousel-scroll.js';

describe('stepIndex', () => {
  it('keeps the current slide when no step crosses the middle of the screen', () => {
    assert.equal(stepIndex(new Set(), 3), 3);
  });
  it('returns the step crossing the middle of the screen', () => {
    assert.equal(stepIndex(new Set([4]), 3), 4);
  });
  it('returns the first slide when scrolling back up (index 0 is a valid answer)', () => {
    assert.equal(stepIndex(new Set([0]), 1), 0);
  });
  it('returns the middle step when several cross the middle', () => {
    assert.equal(stepIndex(new Set([2, 0, 1]), 5), 1);
  });
  it('visits every slide in both directions', () => {
    const slides = 8;
    const down = [];
    let current = 0;
    for (let i = 0; i < slides; i += 1) {
      current = stepIndex(new Set([i]), current);
      down.push(current);
    }
    const up = [];
    for (let i = slides - 1; i >= 0; i -= 1) {
      current = stepIndex(new Set([i]), current);
      up.push(current);
    }
    assert.deepEqual(down, [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.deepEqual(up, [7, 6, 5, 4, 3, 2, 1, 0]);
  });
});

describe('slideScrollTop', () => {
  it('puts slide N one step after the pin start per slide', () => {
    assert.equal(slideScrollTop({ index: 0, pinStart: 400, step: 600 }), 400);
    assert.equal(slideScrollTop({ index: 3, pinStart: 400, step: 600 }), 2200);
  });
});
