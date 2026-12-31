/*
 * Unit tests of the Quote settings (blocks/tcs-content/quote/quote-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUNDS, DEFAULTS, classesOf, isFileNameAlt, normalizeConfig, normalizeKey, settingOf,
} from '../../../../blocks/tcs-content/quote/quote-config.js';

const config = (raw) => normalizeConfig(raw).config;

describe('defaults', () => {
  it('image right on desktop, top on mobile, white, medium speed, on scroll', () => {
    assert.deepEqual(config({}), {
      imagePosition: 'right',
      imagePositionMobile: 'top',
      bgColor: 'bg-white',
      motionSpeed: '',
      animationTrigger: '',
    });
    assert.deepEqual(config(), DEFAULTS);
  });
  it('empty values keep the defaults without warnings', () => {
    const { config: c, warnings } = normalizeConfig({ imagePosition: '', bgColor: '  ' });
    assert.deepEqual(c, DEFAULTS);
    assert.deepEqual(warnings, []);
  });
});

describe('property names', () => {
  it('reads the exact model names and tolerant spellings', () => {
    assert.equal(settingOf('imagePosition'), 'imagePosition');
    assert.equal(settingOf('imagePositionMobile'), 'imagePositionMobile');
    assert.equal(settingOf('image-position-mobile'), 'imagePositionMobile');
    assert.equal(settingOf('BG Color'), 'bgColor');
    assert.equal(settingOf('motionSpeed'), 'motionSpeed');
    assert.equal(settingOf('animationTrigger'), 'animationTrigger');
  });
  it('content rows are not settings', () => {
    ['quote', 'authorName', 'authorDesignation', 'image', 'imageAlt', 'classes'].forEach((name) => {
      assert.equal(settingOf(name), undefined, name);
    });
  });
  it('normalizeKey lower-cases and drops separators', () => {
    assert.equal(normalizeKey('Quote Author Name'), 'quoteauthorname');
    assert.equal(normalizeKey('authorName'), 'authorname');
    assert.equal(normalizeKey(undefined), '');
  });
});

describe('values', () => {
  it('accepts every option of the model', () => {
    assert.equal(config({ imagePosition: 'left' }).imagePosition, 'left');
    assert.equal(config({ imagePositionMobile: 'bottom' }).imagePositionMobile, 'bottom');
    Object.keys(BACKGROUNDS).forEach((bg) => assert.equal(config({ bgColor: bg }).bgColor, bg));
    assert.equal(config({ motionSpeed: 'motion-fast' }).motionSpeed, 'motion-fast');
    assert.equal(config({ motionSpeed: 'motion-slow' }).motionSpeed, 'motion-slow');
    assert.equal(config({ animationTrigger: 'motion-on-load' }).animationTrigger, 'motion-on-load');
  });
  it('is case-insensitive and trims', () => {
    assert.equal(config({ imagePosition: ' Left ' }).imagePosition, 'left');
  });
  it('unknown values fall back to the default with a warning; no authored class names', () => {
    const { config: c, warnings } = normalizeConfig({
      imagePosition: 'center', bgColor: 'bg-dark-green', motionSpeed: 'x" onload="y',
    });
    assert.equal(c.imagePosition, 'right');
    assert.equal(c.bgColor, 'bg-white');
    assert.equal(c.motionSpeed, '');
    assert.equal(warnings.length, 3);
  });
  it('Dark Green and Navy are not offered yet', () => {
    assert.deepEqual(Object.keys(BACKGROUNDS), ['bg-white', 'bg-grey', 'bg-dark']);
  });
});

describe('classes', () => {
  it('defaults with an image', () => {
    assert.deepEqual(classesOf(DEFAULTS, { hasImage: true }), [
      'quote-has-image', 'quote-image-right', 'quote-image-mobile-top', 'bg-white', 'theme-light',
    ]);
  });
  it('without an image', () => {
    assert.equal(classesOf(DEFAULTS)[0], 'quote-no-image');
  });
  it('theme per background', () => {
    assert.ok(classesOf(config({ bgColor: 'bg-grey' })).includes('theme-light'));
    const dark = classesOf(config({ bgColor: 'bg-dark' }));
    assert.ok(dark.includes('bg-dark') && dark.includes('theme-dark'));
    assert.ok(!dark.includes('theme-light'));
  });
  it('motion classes only when chosen', () => {
    assert.ok(!classesOf(DEFAULTS).some((name) => name.startsWith('motion-')));
    const c = classesOf(config({ motionSpeed: 'motion-slow', animationTrigger: 'motion-on-load' }));
    assert.ok(c.includes('motion-slow') && c.includes('motion-on-load'));
  });
  it('never reuses the global block option classes', () => {
    const all = classesOf(config({
      imagePosition: 'left',
      imagePositionMobile: 'bottom',
      bgColor: 'bg-dark',
      motionSpeed: 'motion-fast',
      animationTrigger: 'motion-on-load',
    }), { hasImage: true });
    assert.ok(!all.some((name) => /^(anchor-|hide-block|animate-|padding-|margin-)/.test(name)));
  });
});

describe('alt text', () => {
  const src = './media_1a2b3c.jpeg?width=750&format=jpeg&optimize=medium';
  it('a description is kept', () => {
    assert.equal(isFileNameAlt('Portrait of the CEO', src), false);
  });
  it('the file name (with or without extension) is not a description', () => {
    assert.equal(isFileNameAlt('media_1a2b3c.jpeg', src), true);
    assert.equal(isFileNameAlt('media_1a2b3c', src), true);
    assert.equal(isFileNameAlt('Team-Photo.JPG', '/content/dam/tcs-eds/team-photo.jpg'), true);
  });
  it('empty alt (decorative) and bad URLs are not file names', () => {
    assert.equal(isFileNameAlt('', src), false);
    assert.equal(isFileNameAlt('photo', ''), false);
  });
});
