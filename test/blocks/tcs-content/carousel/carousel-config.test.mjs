/*
 * Unit tests of the Carousel configuration
 * (blocks/tcs-content/carousel/carousel-config.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AUTOPLAY_INTERVALS, LABELS, autoplayInterval, canOptimizeImage, shouldAutoplay, wrapIndex,
} from '../../../../blocks/tcs-content/carousel/carousel-config.js';

const model = JSON.parse(readFileSync(new URL('../../../../blocks/tcs-content/carousel/_carousel.json', import.meta.url)));

describe('autoplayInterval', () => {
  it('reads the Automatic rotation option from the block classes', () => {
    assert.equal(autoplayInterval(['block', 'carousel', 'autoplay-5s']), 5000);
    assert.equal(autoplayInterval(new Set(['carousel', 'autoplay-12s'])), 12000);
  });

  it('is off by default, for "off" and for unknown values', () => {
    assert.equal(autoplayInterval(['carousel']), 0);
    assert.equal(autoplayInterval(['carousel', 'autoplay-off']), 0);
    assert.equal(autoplayInterval(['carousel', 'autoplay-3s']), 0);
    assert.equal(autoplayInterval([]), 0);
  });

  it('covers exactly the options authors can pick in _carousel.json', () => {
    const field = model.models.find((m) => m.id === 'carousel').fields
      .find((f) => f.name === 'classes_autoplay');
    const values = field.options.map((o) => o.value);
    assert.deepEqual(values.sort(), Object.keys(AUTOPLAY_INTERVALS).sort());
    assert.equal(AUTOPLAY_INTERVALS[field.value], 0, 'the default is off');
  });

  it('every rotating option waits at least 5 seconds per slide', () => {
    Object.values(AUTOPLAY_INTERVALS).filter(Boolean).forEach((ms) => assert.ok(ms >= 5000));
  });
});

describe('wrapIndex', () => {
  it('keeps indexes in range', () => {
    assert.equal(wrapIndex(0, 3), 0);
    assert.equal(wrapIndex(2, 3), 2);
  });

  it('wraps past the ends', () => {
    assert.equal(wrapIndex(3, 3), 0);
    assert.equal(wrapIndex(-1, 3), 2);
    assert.equal(wrapIndex(-4, 3), 2);
    assert.equal(wrapIndex(7, 3), 1);
  });

  it('returns 0 without slides', () => {
    assert.equal(wrapIndex(5, 0), 0);
  });
});

describe('shouldAutoplay', () => {
  const base = {
    interval: 5000, slideCount: 3, reducedMotion: false, editor: false,
  };

  it('rotates when chosen, with more than one slide', () => {
    assert.equal(shouldAutoplay(base), true);
  });

  it('never rotates when off, with one slide, for reduced motion or in the editor', () => {
    assert.equal(shouldAutoplay({ ...base, interval: 0 }), false);
    assert.equal(shouldAutoplay({ ...base, slideCount: 1 }), false);
    assert.equal(shouldAutoplay({ ...base, reducedMotion: true }), false);
    assert.equal(shouldAutoplay({ ...base, editor: true }), false);
  });
});

describe('canOptimizeImage', () => {
  const origin = 'https://main--tcs-eds--sradha-tcs.aem.page';

  it('optimises site media and same-origin images', () => {
    assert.equal(canOptimizeImage('./media_1a2b.jpeg?width=750', origin), true);
    assert.equal(canOptimizeImage(`${origin}/en/media_1a2b.jpeg`, origin), true);
    assert.equal(canOptimizeImage('https://www.tcs.com/media_1a2b.png', origin), true);
    assert.equal(canOptimizeImage('/content/dam/tcs-eds/hero.jpg', origin), true);
  });

  it('keeps images from other hosts as delivered', () => {
    assert.equal(canOptimizeImage('https://delivery-p1.adobeaemcloud.com/adobe/assets/x.jpg', origin), false);
  });

  it('rejects values that are not URLs', () => {
    assert.equal(canOptimizeImage('http://[bad', origin), false);
  });
});

describe('labels', () => {
  it('name slides "n of m" and announce the heading when there is one', () => {
    assert.equal(LABELS.slideOf(2, 5), '2 of 5');
    assert.equal(LABELS.status(2, 5, 'Cloud'), 'Slide 2 of 5: Cloud');
    assert.equal(LABELS.status(1, 5, ''), 'Slide 1 of 5');
    assert.equal(LABELS.status(1, 5), 'Slide 1 of 5');
  });
});
