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
  hasParallax,
  hasZigzag,
  headingLevel,
  isConfigKey,
  isImageHref,
  isSafeHref,
  isUsableImageSrc,
  normalizeConfig,
  normalizeCta,
  normalizeKey,
  pick,
  scrollProgress,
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
    // Dark is the default
    assert.deepEqual(blockClassesOf(config), ['theme-dark']);
  });

  it('reads authored values', () => {
    const config = normalizeConfig({
      eyebrow: 'Saved before the eyebrow was removed',
      title: 'Built to last',
      titlehidden: 'true',
      showdescription: 'false',
      titleweight: 'title-regular',
      descriptionsize: 'title-18',
      backgroundcolor: 'bg-navy-color',
      imageanimation: 'images-zigzag-parallax',
      imagecolour: 'images-black-white',
    }, { cellHeading: 'H1' });
    assert.equal(config.title, 'Built to last');
    assert.equal(config.titleType, 'h1');
    // hide title and show description were removed: saved values are ignored
    ['eyebrow', 'titleHidden', 'showDescription'].forEach((key) => assert.equal(key in config, false, key));
    assert.equal(config.titleWeight, 'title-regular');
    assert.equal(config.descriptionSize, 'title-18');
    assert.deepEqual(
      blockClassesOf(config, { hasBackgroundImage: true }),
      ['theme-dark', 'bg-navy-color', 'images-zigzag-parallax', 'images-black-white', 'has-background-image'],
    );
  });

  it('gives Light mode the light theme and Dark mode the dark theme', () => {
    assert.equal(normalizeConfig({}).colorMode, '');
    assert.deepEqual(blockClassesOf(normalizeConfig({ colormode: 'mode-light' })), ['theme-light']);
    assert.deepEqual(blockClassesOf(normalizeConfig({ colormode: ' MODE-LIGHT ' })), ['theme-light']);
    assert.deepEqual(blockClassesOf(normalizeConfig({ colormode: 'mode-dark' })), ['theme-dark']);
    // Light mode has one background: a Background color saved for Dark mode is ignored
    const light = normalizeConfig({ colormode: 'mode-light', backgroundcolor: 'bg-navy-color' });
    assert.equal(light.backgroundColor, '');
    assert.deepEqual(blockClassesOf(light), ['theme-light']);
  });

  it('shows blocks saved with the Grey or Light background before Mode existed in Light mode', () => {
    ['bg-grey', 'bg-light', ' BG-LIGHT '].forEach((value) => {
      const config = normalizeConfig({ backgroundcolor: value });
      assert.equal(config.colorMode, 'mode-light', value);
      assert.equal(config.backgroundColor, '', value);
      assert.deepEqual(blockClassesOf(config), ['theme-light'], value);
    });
  });

  it('gives Dark, Dark Blue, Dark Green and Navy the dark theme', () => {
    assert.deepEqual(blockClassesOf(normalizeConfig({ backgroundcolor: '' })), ['theme-dark']);
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ backgroundcolor: 'bg-dark-blue' })),
      ['theme-dark', 'bg-dark-blue'],
    );
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ backgroundcolor: 'bg-dark-green' })),
      ['theme-dark', 'bg-dark-green'],
    );
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ backgroundcolor: 'BG-NAVY-COLOR' })),
      ['theme-dark', 'bg-navy-color'],
    );
  });

  it('adds the CTA background color class, and drops values that are not offered', () => {
    assert.equal(normalizeConfig({}).ctaBackgroundColor, '');
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ ctabackgroundcolor: 'cta-bg-dark-blue' })),
      ['theme-dark', 'cta-bg-dark-blue'],
    );
    assert.deepEqual(
      blockClassesOf(normalizeConfig({ colormode: 'mode-light', ctabackgroundcolor: ' CTA-BG-DARK ' })),
      ['theme-light', 'cta-bg-dark'],
    );
    assert.equal(normalizeConfig({ ctabackgroundcolor: 'button-bg-white' }).ctaBackgroundColor, '');
  });

  it('marks a block with placed photos, so it keeps the collage height', () => {
    const config = normalizeConfig({});
    assert.deepEqual(blockClassesOf(config, { hasPhotos: true }), ['theme-dark', 'has-photos']);
    assert.deepEqual(
      blockClassesOf(config, { hasBackgroundImage: true, hasPhotos: true }),
      ['theme-dark', 'has-background-image', 'has-photos'],
    );
  });

  it('drops values that are not offered', () => {
    const config = normalizeConfig({ backgroundcolor: 'bg-green', imageanimation: 'spin' });
    assert.equal(config.backgroundColor, '');
    assert.equal(config.imageAnimation, '');
    // earlier values no longer offered: the default, Dark
    assert.equal(normalizeConfig({ backgroundcolor: 'bg-navy' }).backgroundColor, '');
    // the old Dark option (same colour as the default) falls back to the default
    assert.equal(normalizeConfig({ backgroundcolor: 'bg-dark' }).backgroundColor, '');
    assert.equal(normalizeConfig({ backgroundcolor: 'constructor' }).backgroundColor, '');
    assert.equal(normalizeConfig({ backgroundcolor: 'constructor' }).colorMode, '');
    // Semibold and Medium were the same as Default, so they became the Default option
    assert.equal(normalizeConfig({ titleweight: 'title-semibold' }).titleWeight, '');
    assert.equal(normalizeConfig({ descriptionsize: 'title-16' }).descriptionSize, '');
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

describe('hasParallax', () => {
  it('is on for Parallax and Zig-zag parallax', () => {
    assert.equal(hasParallax('images-parallax'), true);
    assert.equal(hasParallax('images-zigzag-parallax'), true);
  });

  it('is off for None, Float and unknown values', () => {
    ['', 'images-float', 'parallax', undefined].forEach((value) => {
      assert.equal(hasParallax(value), false);
    });
  });
});

describe('scrollProgress', () => {
  const viewport = 800;
  const height = 1000;

  it('is -1 as the block enters at the bottom', () => {
    assert.equal(scrollProgress(viewport, height, viewport), -1);
  });

  it('is 0 when the block is centred in the viewport', () => {
    assert.equal(scrollProgress((viewport - height) / 2, height, viewport), 0);
  });

  it('is 1 as the block leaves at the top', () => {
    assert.equal(scrollProgress(-height, height, viewport), 1);
  });

  it('is linear in between', () => {
    assert.equal(scrollProgress((viewport - height) / 2 - 450, height, viewport), 0.5);
  });

  it('is clamped beyond the viewport', () => {
    assert.equal(scrollProgress(viewport * 3, height, viewport), -1);
    assert.equal(scrollProgress(-height * 3, height, viewport), 1);
  });

  it('is 0 when there is nothing to travel', () => {
    assert.equal(scrollProgress(0, 0, 0), 0);
    assert.equal(scrollProgress(0, Number.NaN, viewport), 0);
  });
});

describe('hasZigzag', () => {
  it('is on for Zig-zag animation and Zig-zag animation + parallax movement', () => {
    assert.equal(hasZigzag('images-float'), true);
    assert.equal(hasZigzag('images-zigzag-parallax'), true);
  });

  it('is off for No animation, Parallax movement and unknown values', () => {
    ['', 'images-parallax', 'zigzag', undefined].forEach((value) => {
      assert.equal(hasZigzag(value), false);
    });
  });
});
