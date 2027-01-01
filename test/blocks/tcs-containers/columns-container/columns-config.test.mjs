/*
 * Unit tests of the Columns Container configuration
 * (blocks/tcs-containers/columns-container/columns-config.js). Run: node --test test/
 * Data objects mirror a section's dataset: section-metadata keys as decorateSections()
 * stores them (lower-case, or camel case for classes_* fields).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  backgroundImageOf, columnsClasses, hasLayout, layoutClasses, optionClasses, sectionClasses,
} from '../../../../blocks/tcs-containers/columns-container/columns-config.js';

describe('sectionClasses (Content tab)', () => {
  it('defaults to Full Width without a BG Color', () => {
    assert.deepEqual(sectionClasses({}), ['full-width']);
  });

  it('keeps Fixed Width and adds the BG Color', () => {
    assert.deepEqual(sectionClasses({ sectionwidth: 'fixed-width', containerbgcolor: 'bg-grey' }), ['fixed-width', 'bg-grey']);
  });

  it('switches the dark colours to the dark theme', () => {
    ['bg-dark', 'bg-dark-green', 'bg-navy-color'].forEach((color) => {
      assert.deepEqual(sectionClasses({ containerbgcolor: color }), ['full-width', color, 'theme-dark']);
    });
  });

  it('ignores unknown values and the Default (empty) colour', () => {
    assert.deepEqual(sectionClasses({ sectionwidth: 'wide', containerbgcolor: 'bg-pink' }), ['full-width']);
    assert.deepEqual(sectionClasses({ containerbgcolor: '' }), ['full-width']);
    assert.deepEqual(sectionClasses({ containerbgcolor: 'constructor' }), ['full-width']);
  });

  it('still honours a Content Width saved by the earlier Proxy Section fields', () => {
    assert.deepEqual(sectionClasses({ contentwidth: 'fixed-width' }), ['fixed-width']);
    assert.deepEqual(sectionClasses({ sectionwidth: 'full-width', contentwidth: 'fixed-width' }), ['full-width']);
  });
});

describe('backgroundImageOf', () => {
  it('returns nothing without an image', () => {
    assert.equal(backgroundImageOf({}), null);
    assert.equal(backgroundImageOf({ backgroundimage: '  ' }), null);
  });

  it('is decorative without alt text, meaningful with it', () => {
    assert.deepEqual(backgroundImageOf({ backgroundimage: '/media_1.jpg' }), {
      src: '/media_1.jpg', alt: '', overlay: false, position: 'center',
    });
    assert.equal(backgroundImageOf({ backgroundimage: '/media_1.jpg', backgroundimagealt: ' Team at work ' }).alt, 'Team at work');
  });

  it('tints the image only with a BG Color, as sections do', () => {
    assert.equal(backgroundImageOf({ backgroundimage: '/a.jpg', containerbgcolor: 'bg-navy-color' }).overlay, true);
    assert.equal(backgroundImageOf({ backgroundimage: '/a.jpg', containerbgcolor: '' }).overlay, false);
    assert.equal(backgroundImageOf({ backgroundimage: '/a.jpg', containerbgcolor: 'bg-pink' }).overlay, false);
  });

  it('falls back to the earlier alt text field and overlay switch', () => {
    const image = backgroundImageOf({
      backgroundimage: '/a.jpg', backgroundimagedescription: 'Old alt', backgroundoverlay: 'false', containerbgcolor: 'bg-grey',
    });
    assert.equal(image.alt, 'Old alt');
    assert.equal(image.overlay, false);
  });
});

describe('layoutClasses', () => {
  it('maps the Layout values', () => {
    assert.deepEqual(layoutClasses({
      columnsperrow: 'auto', columnsgap: 'medium', columnsalign: 'top', columnsfrom: 'desktop',
    }), ['per-row-auto', 'gap-medium', 'align-top', 'from-desktop']);
  });

  it('keeps the tcs-corp "large" value and drops unknown ones', () => {
    assert.deepEqual(layoutClasses({ columnsfrom: 'large', columnsgap: 'huge', columnsperrow: '5' }), ['from-large']);
  });

  it('recognises a Columns Container by its Layout values', () => {
    assert.equal(hasLayout({ columnsfrom: 'desktop' }), true);
    assert.equal(hasLayout({ contentwidth: 'full-width' }), false);
  });
});

describe('optionClasses (Additional tab)', () => {
  it('reads the shared options from section-metadata rows', () => {
    assert.deepEqual(optionClasses({
      classesAnchor: 'anchor-our-team',
      classesHideBlock: 'true',
      classesAnimation: 'animate-fade-up',
      classesPaddingleft: 'padding-left-400',
      classesMargintop: 'margin-top-default',
    }), ['anchor-our-team', 'hide-block', 'animate-fade-up', 'padding-left-400']);
  });

  it('reads the shared options kept from the section-metadata classes', () => {
    assert.deepEqual(optionClasses({ columnsOptions: 'hide-block animate-none margin-bottom-800' }), ['hide-block', 'margin-bottom-800']);
  });

  it('keeps the earlier container options working', () => {
    assert.deepEqual(optionClasses({ containeranimation: 'animate-scale-in', containerhide: 'true' }), ['animate-scale-in', 'hide-block']);
  });

  it('never turns other text into classes', () => {
    assert.deepEqual(optionClasses({
      classesAnchor: 'Our Team', classesHideBlock: 'false', classesAnimation: 'x" onclick', columnsOptions: 'block section',
    }), []);
  });

  it('combines Layout and Additional for the synthetic block', () => {
    assert.deepEqual(columnsClasses({ columnsgap: 'small', classesAnimation: 'animate-fade-in' }), ['gap-small', 'animate-fade-in']);
  });
});
