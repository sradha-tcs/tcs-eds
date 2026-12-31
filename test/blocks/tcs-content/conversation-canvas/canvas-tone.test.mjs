/*
 * Unit tests of the light/dark tone behind a floating Conversation Canvas search bar
 * (blocks/tcs-content/conversation-canvas/canvas-tone.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TONES, luminance, parseColor, toneAt, toneOf,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-tone.js';

describe('colours', () => {
  it('reads comma and space separated rgb values', () => {
    assert.deepEqual(parseColor('rgb(10, 33, 50)'), {
      r: 10, g: 33, b: 50, a: 1,
    });
    assert.deepEqual(parseColor('rgba(0, 0, 0, 0.5)'), {
      r: 0, g: 0, b: 0, a: 0.5,
    });
    assert.deepEqual(parseColor('rgb(255 255 255 / 40%)'), {
      r: 255, g: 255, b: 255, a: 0.4,
    });
    assert.equal(parseColor('transparent'), null);
  });

  it('computes the WCAG relative luminance', () => {
    assert.equal(luminance({ r: 0, g: 0, b: 0 }), 0);
    assert.equal(luminance({ r: 255, g: 255, b: 255 }), 1);
  });
});

describe('tone of a band', () => {
  it('dark and light backgrounds', () => {
    assert.equal(toneOf({ backgroundColor: 'rgb(10, 33, 50)' }), TONES.DARK); // Blue 950
    assert.equal(toneOf({ backgroundColor: 'rgb(255, 255, 255)' }), TONES.LIGHT);
  });

  it('a mostly transparent background has no tone', () => {
    assert.equal(toneOf({ backgroundColor: 'rgba(0, 0, 0, 0.2)' }), null);
    assert.equal(toneOf({ backgroundColor: 'rgba(0, 0, 0, 0)' }), null);
  });

  it('a picture covering half the band is read through its text colour', () => {
    assert.equal(toneOf({ backgroundColor: '', mediaCover: 0.5, textColor: 'rgb(255, 255, 255)' }), TONES.DARK);
    assert.equal(toneOf({ backgroundColor: '', mediaCover: 0.8, textColor: 'rgb(12, 12, 12)' }), TONES.LIGHT);
    assert.equal(toneOf({ backgroundColor: 'rgb(255, 255, 255)', mediaCover: 0.2 }), TONES.LIGHT);
  });
});

describe('tone at a point', () => {
  const bands = [
    { top: 0, bottom: 500, tone: TONES.LIGHT },
    { top: 500, bottom: 900, tone: TONES.DARK },
    { top: 600, bottom: 700, tone: TONES.LIGHT }, // a light block inside the dark section
  ];

  it('the innermost band wins; touching edges belong to the lower band', () => {
    assert.equal(toneAt(bands, 100), TONES.LIGHT);
    assert.equal(toneAt(bands, 500), TONES.DARK);
    assert.equal(toneAt(bands, 650), TONES.LIGHT);
  });

  it('outside every band the page tone is used', () => {
    assert.equal(toneAt(bands, 1000), TONES.LIGHT);
    assert.equal(toneAt(bands, 1000, TONES.DARK), TONES.DARK);
  });
});
