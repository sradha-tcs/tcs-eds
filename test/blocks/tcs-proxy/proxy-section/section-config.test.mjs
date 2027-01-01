/*
 * Unit tests of the Proxy Section configuration
 * (blocks/tcs-proxy/proxy-section/section-config.js). Run: node --test test/
 * The input is a section dataset: lowercase keys, string values.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCHOR_PATTERN, SECTION_DEFAULTS, SECTION_STYLES, SECTION_WIDTHS, TEXT_WIDTHS,
  readValue, resolveSectionConfig, toAnchorId,
} from '../../../../blocks/tcs-proxy/proxy-section/section-config.js';

describe('defaults', () => {
  it('Full Width, default text width, Default style, no image, no warnings', () => {
    const c = resolveSectionConfig({});
    assert.equal(c.sectionWidth, 'full-width');
    assert.equal(c.textWidth, 'text-width-default');
    assert.equal(c.sectionStyle, '');
    assert.equal(c.roundedEdge, false);
    assert.equal(c.image, null);
    assert.deepEqual(c.warnings, []);
  });
  it('the defaults are approved values', () => {
    assert.ok(SECTION_WIDTHS.includes(SECTION_DEFAULTS.sectionWidth));
    assert.ok(TEXT_WIDTHS.includes(SECTION_DEFAULTS.textWidth));
    assert.ok(Object.hasOwn(SECTION_STYLES, SECTION_DEFAULTS.sectionStyle));
  });
});

describe('Width Type', () => {
  it('reads sectionWidth', () => {
    assert.equal(resolveSectionConfig({ sectionwidth: 'fixed-width' }).sectionWidth, 'fixed-width');
  });
  it('still reads contentWidth saved before the rename', () => {
    assert.equal(resolveSectionConfig({ contentwidth: 'fixed-width' }).sectionWidth, 'fixed-width');
  });
  it('sectionWidth wins over contentWidth', () => {
    const c = resolveSectionConfig({ sectionwidth: 'full-width', contentwidth: 'fixed-width' });
    assert.equal(c.sectionWidth, 'full-width');
  });
  it('an unknown value falls back to Full Width with a warning', () => {
    const c = resolveSectionConfig({ sectionwidth: 'wide' });
    assert.equal(c.sectionWidth, 'full-width');
    assert.equal(c.warnings.length, 1);
  });
});

describe('Text width', () => {
  it('reads With Right Space', () => {
    assert.equal(resolveSectionConfig({ textwidth: 'text-width-right-space' }).textWidth, 'text-width-right-space');
  });
  it('an unknown value falls back to the default with a warning', () => {
    const c = resolveSectionConfig({ textwidth: 'narrow' });
    assert.equal(c.textWidth, 'text-width-default');
    assert.equal(c.warnings.length, 1);
  });
});

describe('Style', () => {
  it('reads Grey and Dark', () => {
    assert.equal(resolveSectionConfig({ sectionstyle: 'bg-grey' }).sectionStyle, 'bg-grey');
    assert.equal(resolveSectionConfig({ sectionstyle: 'bg-dark' }).sectionStyle, 'bg-dark');
  });
  it('only the approved values: Default, Grey, Dark', () => {
    assert.deepEqual(Object.keys(SECTION_STYLES), ['', 'bg-grey', 'bg-dark']);
  });
  it('Grey and Dark reuse the global.css classes; Default adds none', () => {
    assert.deepEqual(SECTION_STYLES[''].classes, []);
    assert.deepEqual(SECTION_STYLES['bg-grey'].classes, ['theme-light', 'light']);
    assert.deepEqual(SECTION_STYLES['bg-dark'].classes, ['dark']);
  });
  it('an unknown value (e.g. a colour not added yet) falls back to Default with a warning', () => {
    const c = resolveSectionConfig({ sectionstyle: 'bg-navy-color' });
    assert.equal(c.sectionStyle, '');
    assert.equal(c.warnings.length, 1);
  });
  it('blank or never saved is Default: no colour, no warning', () => {
    assert.equal(resolveSectionConfig({ sectionstyle: '' }).sectionStyle, '');
    assert.equal(resolveSectionConfig({ sectionstyle: '  ' }).sectionStyle, '');
    assert.deepEqual(resolveSectionConfig({ sectionstyle: '' }).warnings, []);
  });
  it('former Style Mode / Background Color values apply no colour', () => {
    const c = resolveSectionConfig({ stylemode: 'dark', backgroundcolorlight: 'light-canvas', backgroundcolordark: 'dark-panel' });
    assert.equal(c.sectionStyle, '');
    assert.deepEqual(c.warnings, []);
  });
});

describe('readValue', () => {
  it('prefers the current key, then the legacy key', () => {
    assert.equal(readValue({ a: 'x', b: 'y' }, 'a', 'b'), 'x');
    assert.equal(readValue({ b: 'y' }, 'a', 'b'), 'y');
    assert.equal(readValue({ a: '', b: 'y' }, 'a', 'b'), 'y');
    assert.equal(readValue({}, 'a', 'b'), undefined);
  });
});

describe('unchanged properties', () => {
  it('background image with alt text', () => {
    const c = resolveSectionConfig({ backgroundimage: '/media_1.jpg', backgroundimagedescription: ' Team ' });
    assert.deepEqual(c.image, { src: '/media_1.jpg', alt: 'Team', overlay: false });
  });
  it('the overlay applies only with a Style colour, never with Default', () => {
    const image = (sectionstyle) => resolveSectionConfig({ backgroundimage: '/media_1.jpg', sectionstyle }).image;
    assert.equal(image('').overlay, false);
    assert.equal(image(undefined).overlay, false);
    assert.equal(image('bg-grey').overlay, true);
    assert.equal(image('bg-dark').overlay, true);
    assert.equal(image('bg-navy-color').overlay, false);
  });
  it('Image Overlay and Focal Point saved before their removal are ignored, without warnings', () => {
    const c = resolveSectionConfig({ backgroundimage: '/media_1.jpg', backgroundoverlay: 'false', backgroundposition: 'top' });
    assert.deepEqual(c.image, { src: '/media_1.jpg', alt: '', overlay: false });
    assert.deepEqual(c.warnings, []);
  });
});

describe('Anchor name', () => {
  const valid = new RegExp(ANCHOR_PATTERN);
  it('accepts the documented examples', () => {
    ['overview', '#overview', 'our-offices', '2026-results', 'a--b'].forEach((name) => assert.ok(valid.test(name), name));
  });
  it('rejects upper case, spaces and a leading hyphen', () => {
    ['Overview', 'our offices', '-overview', '##overview'].forEach((name) => assert.ok(!valid.test(name), name));
  });
  it('a valid name becomes the id as typed, without "#"', () => {
    assert.equal(toAnchorId('overview'), 'overview');
    assert.equal(toAnchorId('#our-offices'), 'our-offices');
    assert.equal(toAnchorId('2026-results'), '2026-results');
    assert.equal(toAnchorId('a--b'), 'a--b');
  });
  it('names saved under the previous rule keep their id', () => {
    ['our-services', 'section2', 'a-b-c'].forEach((name) => assert.equal(toAnchorId(name), name));
  });
  it('other input is normalised; nothing valid gives an empty id', () => {
    assert.equal(toAnchorId('  Our Offices '), 'our-offices');
    assert.equal(toAnchorId('--x'), 'x');
    assert.equal(toAnchorId('!!!'), '');
    assert.equal(toAnchorId(undefined), '');
  });
});
