/*
 * Unit tests of the Gen Carousel controls layout
 * (blocks/tcs-containers/gen-carousel/gen-carousel-controls.js). Run: node --test test/
 * Arrow navigation style values follow the block description sheet:
 * default (no arrows), arrows, arrows-counter, arrows-counter-inline.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NAVIGATION_STYLES, controlsLayout, readArrowStyle, readNavigationStyle,
} from '../../../../blocks/tcs-containers/gen-carousel/gen-carousel-controls.js';

const classList = (...names) => ({ contains: (name) => names.includes(name) });
const MANUAL = { manual: true, auto: false };
const AUTO = { manual: false, auto: true };

describe('readNavigationStyle', () => {
  it('defaults to "default" when no style class is set', () => {
    assert.equal(readNavigationStyle(classList('gen-carousel', 'manual-scroll')), 'default');
  });
  it('reads every authored value', () => {
    NAVIGATION_STYLES.forEach((style) => {
      assert.equal(readNavigationStyle(classList('gen-carousel', style)), style);
    });
  });
});

describe('readArrowStyle', () => {
  it('defaults to the inline chevrons', () => {
    assert.equal(readArrowStyle(classList('gen-carousel')), 'arrow-inline');
    assert.equal(readArrowStyle(classList('gen-carousel', 'arrows')), 'arrow-inline');
  });
  it('Counter with Arrows defaults to straight arrows (design)', () => {
    assert.equal(readArrowStyle(classList('gen-carousel', 'arrows-counter')), 'arrow-block');
    assert.equal(readArrowStyle(classList('gen-carousel', 'arrows-counter-inline')), 'arrow-block');
  });
  it('an authored arrow style wins', () => {
    assert.equal(readArrowStyle(classList('gen-carousel', 'arrows-counter', 'arrow-inline')), 'arrow-inline');
  });
});

describe('controlsLayout', () => {
  it('Default (No Navigation): dots only, no arrows', () => {
    assert.deepEqual(
      controlsLayout({ nav: MANUAL, navigationStyle: 'default' }),
      {
        arrows: 'none', dots: true, loop: false, hideEnds: true,
      },
    );
  });
  it('Arrows: arrows inline with the dots', () => {
    const layout = controlsLayout({ nav: MANUAL, navigationStyle: 'arrows' });
    assert.equal(layout.arrows, 'inline');
    assert.equal(layout.dots, true);
  });
  it('01 / 05 Counter with Arrows: counter and arrows, no dots', () => {
    const layout = controlsLayout({ nav: MANUAL, navigationStyle: 'arrows-counter' });
    assert.equal(layout.arrows, 'counter');
    assert.equal(layout.dots, false);
  });
  it('← 01 / 05 → Counter between Arrows: counter between the arrows, no dots', () => {
    const layout = controlsLayout({ nav: MANUAL, navigationStyle: 'arrows-counter-inline' });
    assert.equal(layout.arrows, 'counter-inline');
    assert.equal(layout.dots, false);
  });
  it('the existing styles are unchanged by the new one', () => {
    assert.equal(readNavigationStyle(classList('gen-carousel', 'arrows-counter')), 'arrows-counter');
    assert.equal(readNavigationStyle(classList('gen-carousel', 'arrows-counter-inline')), 'arrows-counter-inline');
  });
  it('Auto Scroll shows no arrows, only the dots', () => {
    NAVIGATION_STYLES.forEach((navigationStyle) => {
      const layout = controlsLayout({ nav: AUTO, navigationStyle });
      assert.equal(layout.arrows, 'none');
      assert.equal(layout.dots, true);
    });
  });
  it('never loops', () => {
    assert.equal(controlsLayout({ nav: MANUAL, navigationStyle: 'arrows' }).loop, false);
  });
});
