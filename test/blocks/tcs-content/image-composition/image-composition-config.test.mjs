/*
 * Unit tests: blocks/tcs-content/image-composition/image-composition-config.js
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_IMAGES,
  assignSlots,
  blockClassesOf,
  ctaClassesOf,
  effectiveTreatment,
  hasCta,
  headingLevel,
  isConfigKey,
  isImageHref,
  isSafeHref,
  isUsableImageSrc,
  normalizeConfig,
  normalizeCta,
  normalizeKey,
  pick,
} from '../../../../blocks/tcs-content/image-composition/image-composition-config.js';

/*
 * Unsafe link samples, assembled at run time: ESLint's no-script-url rule flags a
 * "javascript:" string literal even when it is only test data.
 */
const SCRIPT_HREF = `${['java', 'script'].join('')}:alert(1)`;
const SCRIPT_HREF_MIXED_CASE = `${['Java', 'Script'].join('')}:void(0)`;

describe('normalizeKey / isConfigKey', () => {
  it('lower-cases and keeps letters and digits only', () => {
    assert.equal(normalizeKey('primaryCtaText'), 'primaryctatext');
    assert.equal(normalizeKey(' Primary CTA text '), 'primaryctatext');
    assert.equal(normalizeKey(undefined), '');
  });

  it('recognises block properties and nothing else', () => {
    assert.equal(isConfigKey('imageAnimation'), true);
    assert.equal(isConfigKey('Background Image Alt'), true);
    assert.equal(isConfigKey('image'), false);
    assert.equal(isConfigKey('black-white'), false);
    assert.equal(isConfigKey(''), false);
  });

  it('still recognises removed properties, so they never become items', () => {
    ['eyebrow', 'Eyebrow', 'titleHidden', 'showDescription', 'primaryCtaBackground', 'primaryCtaShape', 'secondaryCtaBackground', 'secondaryCtaShape']
      .forEach((key) => assert.equal(isConfigKey(key), true, key));
  });
});

describe('pick', () => {
  it('accepts only allowed values, trimmed and case-insensitive', () => {
    assert.equal(pick(' H3 ', ['h2', 'h3'], 'h2'), 'h3');
    assert.equal(pick('h9', ['h2', 'h3'], 'h2'), 'h2');
    assert.equal(pick(undefined, ['', 'x'], 'x'), '');
  });
});

describe('isSafeHref', () => {
  it('allows relative, fragment, http(s), mailto and tel links', () => {
    ['/en/page', '#top', '?q=1', 'page.html', 'https://example.com', 'http://example.com',
      'mailto:a@example.com', 'tel:+100'].forEach((href) => assert.equal(isSafeHref(href), true, href));
  });

  it('rejects empty and script or data links', () => {
    ['', '  ', SCRIPT_HREF, SCRIPT_HREF_MIXED_CASE, 'data:text/html,x', 'vbscript:x']
      .forEach((href) => assert.equal(isSafeHref(href), false, href));
  });

  it('rejects script links hidden by characters the browser removes', () => {
    // the URL parser drops tabs and line breaks and trims leading control characters
    ['java\nscript:alert(1)', 'java\tscript:alert(1)', 'jav\r\nascript:alert(1)',
      `\u0001${SCRIPT_HREF}`, ` \u0000${SCRIPT_HREF}`]
      .forEach((href) => assert.equal(isSafeHref(href), false, JSON.stringify(href)));
  });

  it('rejects links that are not valid URLs', () => {
    assert.equal(isSafeHref('http://[bad'), false);
  });
});

describe('isImageHref', () => {
  it('accepts links to image files and to AEM Assets or Dynamic Media assets', () => {
    [
      '/content/dam/tcs/careers/team.jpg',
      '/content/dam/tcs/careers/team',
      'https://example.com/media/photo.WEBP',
      'https://example.com/media/photo.png?width=750',
      'https://delivery-p1-e2.adobeaemcloud.com/adobe/assets/urn:aaid:aem:1234/as/team.avif',
      'https://delivery-p1-e2.adobeaemcloud.com/adobe/assets/urn:aaid:aem:1234',
      'https://s7d1.scene7.com/is/image/TCS/team',
    ].forEach((href) => assert.equal(isImageHref(href), true, href));
  });

  it('rejects links to pages and links that are not readable or not http(s)', () => {
    [
      '/careers',
      'https://example.com/about-us',
      'https://example.com/report.pdf',
      '',
      undefined,
      'http://[bad.jpg',
      'mailto:jobs@example.com',
      `${SCRIPT_HREF}.jpg`,
    ].forEach((href) => assert.equal(isImageHref(href), false, String(href)));
  });
});

describe('isUsableImageSrc', () => {
  it('accepts any image address the browser can read', () => {
    ['/media_1.jpeg?width=750', 'https://example.com/a.jpg', 'data:image/svg+xml,%3Csvg%3E'].forEach((src) => {
      assert.equal(isUsableImageSrc(src), true, src);
    });
  });

  it('rejects empty and unreadable addresses, so the block is never broken by one', () => {
    ['', '   ', undefined, 'http://[bad', 'https://exa mple.com/a.jpg'].forEach((src) => {
      assert.equal(isUsableImageSrc(src), false, String(src));
    });
  });
});

describe('headingLevel', () => {
  it('prefers the authored level', () => {
    assert.equal(headingLevel('h4', 'H2'), 'h4');
  });

  it('falls back to the heading in the title cell, then h2', () => {
    assert.equal(headingLevel('', 'H3'), 'h3');
    assert.equal(headingLevel('', 'H6'), 'h5');
    assert.equal(headingLevel('', ''), 'h2');
    assert.equal(headingLevel('h6', ''), 'h2');
  });
});

describe('normalizeCta / hasCta / ctaClassesOf', () => {
  it('uses the model defaults', () => {
    const cta = normalizeCta({ primarycta: '/a', primaryctalinktext: 'Read' }, 'primary', 'primary');
    assert.deepEqual(cta, {
      href: '/a',
      text: 'Read',
      newWindow: false,
      variant: 'primary',
      arrow: true,
    });
    assert.deepEqual(ctaClassesOf(cta), ['button', 'primary']);
  });

  it('lets the CTA text win over the link text and reads every option', () => {
    const cta = normalizeCta({
      secondarycta: 'https://example.com',
      secondaryctatext: 'Contact us',
      secondaryctalinktext: 'https://example.com',
      secondaryctatarget: 'new-window',
      secondaryctastyle: 'secondary-no-arrow',
    }, 'secondary', 'secondary');
    assert.equal(cta.text, 'Contact us');
    assert.equal(cta.newWindow, true);
    assert.deepEqual(ctaClassesOf(cta), ['button', 'secondary', 'no-arrow']);
  });

  it('replaces unknown options with defaults', () => {
    const cta = normalizeCta({ primaryctastyle: 'ghost' }, 'primary', 'primary');
    assert.equal(cta.variant, 'primary');
    assert.equal(cta.arrow, true);
  });

  it('ignores a background or shape saved before those options were removed', () => {
    const cta = normalizeCta({
      primarycta: '/a',
      primaryctatext: 'Go',
      primaryctabackground: 'button-bg-white',
      primaryctashape: 'button-rectangle',
    }, 'primary', 'primary');
    assert.deepEqual(ctaClassesOf(cta), ['button', 'primary']);
  });

  it('renders only with a safe link and a name', () => {
    assert.equal(hasCta({ href: '/a', text: 'Go' }), true);
    assert.equal(hasCta({ href: '', text: 'Go' }), false);
    assert.equal(hasCta({ href: '/a', text: '' }), false);
    assert.equal(hasCta({ href: SCRIPT_HREF, text: 'Go' }), false);
  });
});

describe('normalizeConfig / blockClassesOf', () => {
  it('fills every default from an empty block', () => {
    const config = normalizeConfig({});
    assert.equal(config.titleType, 'h2');
    assert.equal(config.backgroundColor, '');
    assert.equal(config.imageAnimation, '');
    assert.equal(config.imageColour, '');
    assert.equal(config.primaryCta.variant, 'primary');
    assert.equal(config.secondaryCta.variant, 'secondary');
    assert.deepEqual(blockClassesOf(config), ['theme-light']);
  });

  it('reads authored values', () => {
    const config = normalizeConfig({
      eyebrow: 'Saved before the eyebrow was removed',
      title: 'Built to last',
      titlehidden: 'true',
      showdescription: 'false',
      titleweight: 'title-semibold',
      descriptionsize: 'title-18',
      backgroundcolor: 'bg-navy-color',
      imageanimation: 'images-zigzag-parallax',
      imagecolour: 'images-black-white',
    }, { cellHeading: 'H1' });
    assert.equal(config.title, 'Built to last');
    assert.equal(config.titleType, 'h1');
    // hide title and show description were removed: saved values are ignored
    ['eyebrow', 'titleHidden', 'showDescription'].forEach((key) => assert.equal(key in config, false, key));
    assert.equal(config.titleWeight, 'title-semibold');
    assert.equal(config.descriptionSize, 'title-18');
    assert.deepEqual(
      blockClassesOf(config, { hasBackgroundImage: true }),
      ['theme-dark', 'bg-navy-color', 'images-zigzag-parallax', 'images-black-white', 'has-background-image'],
    );
  });

  it('gives Light the light theme and Dark and Navy the dark theme', () => {
    assert.deepEqual(blockClassesOf(normalizeConfig({ backgroundcolor: '' })), ['theme-light']);
    assert.deepEqual(blockClassesOf(normalizeConfig({ backgroundcolor: 'bg-dark' })), ['theme-dark', 'bg-dark']);
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ backgroundcolor: 'BG-NAVY-COLOR' })),
      ['theme-dark', 'bg-navy-color'],
    );
  });

  it('marks a block with placed photos, so it keeps the collage height', () => {
    const config = normalizeConfig({});
    assert.deepEqual(blockClassesOf(config, { hasPhotos: true }), ['theme-light', 'has-photos']);
    assert.deepEqual(
      blockClassesOf(config, { hasBackgroundImage: true, hasPhotos: true }),
      ['theme-light', 'has-background-image', 'has-photos'],
    );
  });

  it('drops values that are not offered', () => {
    const config = normalizeConfig({ backgroundcolor: 'bg-green', imageanimation: 'spin' });
    assert.equal(config.backgroundColor, '');
    assert.equal(config.imageAnimation, '');
    // the earlier Navy value is no longer offered: Light
    assert.equal(normalizeConfig({ backgroundcolor: 'bg-navy' }).backgroundColor, '');
  });
});

describe('effectiveTreatment', () => {
  it('uses the item treatment for Per image, black and white by default', () => {
    assert.equal(effectiveTreatment('normal', ''), 'normal');
    assert.equal(effectiveTreatment('', ''), 'black-white');
    assert.equal(effectiveTreatment('sepia', ''), 'black-white');
  });

  it('lets the block Image color win', () => {
    assert.equal(effectiveTreatment('black-white', 'images-normal'), 'normal');
    assert.equal(effectiveTreatment('normal', 'images-black-white'), 'black-white');
  });
});

describe('assignSlots', () => {
  const items = (count, without = []) => Array.from(
    { length: count },
    (_, index) => ({ id: index + 1, image: !without.includes(index + 1) }),
  );
  const ids = (list) => list.map((item) => item.id);
  const withImage = (item) => item.image;

  it('places up to nine images in authoring order', () => {
    const { placed, missing, extra } = assignSlots(items(4), withImage);
    assert.deepEqual(ids(placed), [1, 2, 3, 4]);
    assert.equal(missing.length, 0);
    assert.equal(extra.length, 0);
  });

  it('skips items without an image and reports them', () => {
    const { placed, missing } = assignSlots(items(5, [2, 4]), withImage);
    assert.deepEqual(ids(placed), [1, 3, 5]);
    assert.deepEqual(ids(missing), [2, 4]);
  });

  it('reports images beyond nine', () => {
    const { placed, extra } = assignSlots(items(12), withImage);
    assert.equal(placed.length, MAX_IMAGES);
    assert.deepEqual(ids(extra), [10, 11, 12]);
  });

  it('handles no items', () => {
    assert.deepEqual(assignSlots([], withImage), { placed: [], missing: [], extra: [] });
  });
});
