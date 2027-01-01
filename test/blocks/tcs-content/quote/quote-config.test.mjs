/*
 * Unit tests of the Quote settings (blocks/tcs-content/quote/quote-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUNDS, DEFAULTS, cardClassesOf, classesOf, flag, isFileNameAlt, normalizeConfig,
  normalizeKey, settingOf, trimLeadingQuoteMarks, trimTrailingQuoteMarks,
} from '../../../../blocks/tcs-content/quote/quote-config.js';

const config = (raw) => normalizeConfig(raw).config;

describe('defaults', () => {
  it('image right on desktop, top on mobile, white, medium speed, on scroll', () => {
    assert.deepEqual(config({}), {
      displayQuotes: true,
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
    assert.equal(settingOf('displayQuotes'), 'displayQuotes');
    assert.equal(settingOf('Display Quotes'), 'displayQuotes');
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

describe('block classes (layout and motion)', () => {
  it('defaults with an image', () => {
    assert.deepEqual(classesOf(DEFAULTS, { hasImage: true }), [
      'quote-has-image', 'quote-image-right', 'quote-image-mobile-top', 'bg-white', 'theme-light',
    ]);
  });
  it('without an image', () => {
    assert.equal(classesOf(DEFAULTS)[0], 'quote-no-image');
  });
  it('BG Color is on the block: white and grey light theme, dark the dark theme', () => {
    const bgOf = (bgColor) => classesOf(config({ bgColor }), { hasImage: true })
      .filter((name) => /^(bg|theme)-/.test(name));
    assert.deepEqual(bgOf('bg-white'), ['bg-white', 'theme-light']);
    assert.deepEqual(bgOf('bg-grey'), ['bg-grey', 'theme-light']);
    assert.deepEqual(bgOf('bg-dark'), ['bg-dark', 'theme-dark']);
    assert.deepEqual(bgOf('bg-navy'), ['bg-white', 'theme-light']);
  });
  it('motion classes only when chosen', () => {
    assert.ok(!classesOf(DEFAULTS).some((name) => name.startsWith('motion-')));
    const c = classesOf(config({ motionSpeed: 'motion-slow', animationTrigger: 'motion-on-load' }));
    assert.ok(c.includes('motion-slow') && c.includes('motion-on-load'));
  });
  it('never reuses the global block option classes', () => {
    const all = [...classesOf(config({
      imagePosition: 'left',
      imagePositionMobile: 'bottom',
      bgColor: 'bg-dark',
      motionSpeed: 'motion-fast',
      animationTrigger: 'motion-on-load',
    }), { hasImage: true }), ...cardClassesOf(config({ bgColor: 'bg-dark' }), { hasText: true })];
    assert.ok(!all.some((name) => /^(anchor-|hide-block|animate-|padding-|margin-)/.test(name)));
  });
});

describe('card classes (quotation marks)', () => {
  it('the card never repeats the BG Color classes of the block', () => {
    Object.keys(BACKGROUNDS).forEach((bg) => {
      const c = cardClassesOf(config({ bgColor: bg }), { hasText: true });
      assert.ok(!c.some((name) => /^(bg|theme)-/.test(name)), bg);
    });
  });
  it('quotation marks only when the quote has text', () => {
    assert.ok(!cardClassesOf(DEFAULTS).includes('quote-has-marks'));
    assert.ok(cardClassesOf(DEFAULTS, { hasText: true }).includes('quote-has-marks'));
  });
  it('Display Quotes off: no quotation marks (and no reserved mark columns)', () => {
    const off = config({ displayQuotes: 'false' });
    assert.deepEqual(cardClassesOf(off, { hasText: true }), []);
    assert.ok(!cardClassesOf(off).includes('quote-has-marks'));
  });
  it('Display Quotes on or missing: quotation marks', () => {
    assert.ok(cardClassesOf(config({ displayQuotes: 'true' }), { hasText: true }).includes('quote-has-marks'));
    assert.ok(cardClassesOf(config({}), { hasText: true }).includes('quote-has-marks'));
  });
});

describe('Display Quotes toggle', () => {
  it('missing or empty: on (existing Quotes keep their marks)', () => {
    assert.equal(config({}).displayQuotes, true);
    const { config: c, warnings } = normalizeConfig({ displayQuotes: '' });
    assert.equal(c.displayQuotes, true);
    assert.deepEqual(warnings, []);
  });
  it('true values: on', () => {
    ['true', 'TRUE', 'True', ' true ', 'yes', 'on', '1'].forEach((v) => {
      assert.equal(config({ displayQuotes: v }).displayQuotes, true, v);
    });
  });
  it('false values: off; the text "false" is never on', () => {
    ['false', 'FALSE', 'False', ' false ', 'no', 'off', '0'].forEach((v) => {
      assert.equal(config({ displayQuotes: v }).displayQuotes, false, v);
    });
  });
  it('the authored row name "Display Quotes" works too', () => {
    assert.equal(config({ 'Display Quotes': 'false' }).displayQuotes, false);
  });
  it('unknown values: on, with a warning', () => {
    const { config: c, warnings } = normalizeConfig({ displayQuotes: 'maybe' });
    assert.equal(c.displayQuotes, true);
    assert.equal(warnings.length, 1);
  });
  it('flag() reads booleans and text, else the fallback', () => {
    assert.equal(flag(true, false), true);
    assert.equal(flag(false, true), false);
    assert.equal(flag('Off', true), false);
    assert.equal(flag('On', false), true);
    assert.equal(flag(undefined, true), true);
    assert.equal(flag('maybe', false), false);
  });
});

describe('typed quotation marks', () => {
  it('removes double marks the author typed at the start and end', () => {
    assert.equal(trimLeadingQuoteMarks('\u201CInnovation begins'), 'Innovation begins');
    assert.equal(trimTrailingQuoteMarks('with curiosity.\u201D'), 'with curiosity.');
    assert.equal(trimLeadingQuoteMarks('"Innovation'), 'Innovation');
    assert.equal(trimTrailingQuoteMarks('curiosity." '), 'curiosity. ');
    assert.equal(trimLeadingQuoteMarks('\u00AB Bonjour'), 'Bonjour');
    assert.equal(trimLeadingQuoteMarks('\u201E\u201CDoppelt'), 'Doppelt');
  });
  it('keeps leading whitespace, inner marks, single quotes and apostrophes', () => {
    assert.equal(trimLeadingQuoteMarks('  \u201CHi'), '  Hi');
    assert.equal(trimLeadingQuoteMarks('She said \u201Cyes\u201D'), 'She said \u201Cyes\u201D');
    assert.equal(trimTrailingQuoteMarks("the students'"), "the students'");
    assert.equal(trimLeadingQuoteMarks("'Tis"), "'Tis");
  });
  it('text without marks is unchanged; empty input is safe', () => {
    assert.equal(trimLeadingQuoteMarks('Innovation begins with curiosity.'), 'Innovation begins with curiosity.');
    assert.equal(trimTrailingQuoteMarks(undefined), '');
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
