/*
 * DOM tests for blocks/tcs-content/image-composition/image-composition.js: decorate()
 * on authored markup, in jsdom. Run with node --test test/.
 *
 * scripts/scripts.js runs the whole page load when imported, so it is replaced by
 * helpers/scripts-stub.mjs (the two helpers the block uses); scripts/aem.js is the
 * real one. jsdom has no matchMedia or IntersectionObserver: small stand-ins below.
 */
/* global globalThis */
import {
  after, beforeEach, describe, it,
} from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';

const STUB = new URL('./helpers/scripts-stub.mjs', import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('/scripts/scripts.js')) return { url: STUB, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const { window } = dom;
/** What the stand-ins report: reduced motion, native scroll-driven animations. */
const media = { reducedMotion: false, nativeScrollTimeline: false };
window.matchMedia = (query) => ({
  matches: query.includes('prefers-reduced-motion: reduce') && media.reducedMotion,
  media: query,
});
window.CSS = { supports: () => media.nativeScrollTimeline };

/**
 * IntersectionObserver stand-in: records every observer and what it observes; a test
 * makes a target enter or leave the viewport with intersect().
 */
class FakeIntersectionObserver {
  constructor(callback) {
    this.callback = callback;
    this.targets = [];
    FakeIntersectionObserver.instances.push(this);
  }

  observe(target) {
    this.targets.push(target);
  }

  disconnect() {
    this.targets = [];
  }
}
FakeIntersectionObserver.instances = [];
window.IntersectionObserver = FakeIntersectionObserver;

/**
 * Tells every observer watching the target that it entered or left the viewport.
 * @param {Element} target
 * @param {boolean} isIntersecting
 */
function intersect(target, isIntersecting) {
  FakeIntersectionObserver.instances
    .filter((observer) => observer.targets.includes(target))
    .forEach((observer) => observer.callback([{ target, isIntersecting }], observer));
}

/** The observers watching the target. */
const observersOf = (target) => FakeIntersectionObserver.instances
  .filter((observer) => observer.targets.includes(target));

// jsdom's own AbortController too: its addEventListener accepts only its own AbortSignal
['window', 'document', 'IntersectionObserver', 'MutationObserver', 'CustomEvent', 'HTMLElement', 'AbortController']
  .forEach((name) => {
    Object.defineProperty(globalThis, name, {
      value: name === 'window' ? window : window[name],
      configurable: true,
      writable: true,
    });
  });

const { default: decorate } = await import('../../../../blocks/tcs-content/image-composition/image-composition.js');
const { scrollProgress } = await import('../../../../blocks/tcs-content/image-composition/image-composition-config.js');

after(() => {
  hooks.deregister();
  window.close();
});

/* ----------------------------------------------------------------- helpers */

/** A settings row: key cell, value cell. */
const row = (key, value) => `<div><div>${key}</div><div>${value}</div></div>`;

/** A Collage Image Item row: image cell, then (optionally) its treatment. */
const item = (n, treatment = '') => `<div><div><picture><img src="/media/photo-${n}.jpg" alt="Photo ${n}"></picture></div>${treatment ? `<div>${treatment}</div>` : ''}</div>`;

/** n item rows. */
const items = (n, treatment) => Array.from({ length: n }, (_, i) => item(i + 1, treatment));

/**
 * Puts a block with these rows on the page and decorates it.
 * @param {string[]} rows
 * @param {{classes?: string, editor?: boolean}} [options]
 * @returns {Promise<HTMLElement>}
 */
async function render(rows, { classes = '', editor = false } = {}) {
  const main = document.querySelector('main');
  main.innerHTML = `<div class="section"><div class="image-composition block ${classes}"${editor ? ' data-aue-resource="urn:test"' : ''}>${rows.join('')}</div></div>`;
  const block = main.querySelector('.image-composition');
  await decorate(block);
  return block;
}

const nextFrames = () => new Promise((resolve) => { setTimeout(resolve, 100); });

beforeEach(() => {
  media.reducedMotion = false;
  media.nativeScrollTimeline = false;
  FakeIntersectionObserver.instances = [];
});

/* ------------------------------------------------------------------- tests */

describe('image-composition decorate: content and CTAs', () => {
  it('builds the title, description and both CTAs from the settings rows', async () => {
    const block = await render([
      row('title', 'Shape the future'),
      row('titleType', 'h3'),
      row('description', '<p>First.</p><p>Second.</p>'),
      row('primaryCtaText', 'Find a role'),
      row('primaryCta', '<a href="/careers">/careers</a>'),
      row('secondaryCtaText', 'Life at TCS'),
      row('secondaryCta', '<a href="https://www.tcs.com/life">life</a>'),
      row('secondaryCtaTarget', 'new-window'),
      row('secondaryCtaStyle', 'secondary-no-arrow'),
    ]);
    const title = block.querySelector('.image-composition-title');
    assert.equal(title.tagName, 'H3');
    assert.equal(title.textContent, 'Shape the future');
    assert.deepEqual(
      [...block.querySelectorAll('.image-composition-description p')].map((p) => p.textContent),
      ['First.', 'Second.'],
    );

    const [primary, secondary] = block.querySelectorAll('.image-composition-ctas p.button-wrapper > a');
    assert.equal(primary.getAttribute('href'), '/careers');
    assert.equal(primary.className, 'button primary');
    assert.equal(primary.querySelector('.image-composition-cta-label').textContent, 'Find a role');
    assert.equal(primary.querySelector('.image-composition-cta-icon').getAttribute('aria-hidden'), 'true');
    assert.equal(primary.target, '');

    assert.equal(secondary.className, 'button secondary no-arrow');
    assert.equal(secondary.querySelector('.image-composition-cta-icon'), null);
    assert.equal(secondary.target, '_blank');
    assert.equal(secondary.rel, 'noopener noreferrer');
    assert.equal(secondary.querySelector('.visually-hidden').textContent, ' (opens in a new tab)');
  });

  it('leaves out a CTA with an unsafe link or no name', async () => {
    const block = await render([
      row('title', 'Title'),
      row('primaryCtaText', 'Run'),
      row('primaryCta', '<a href="javascript:alert(1)">run</a>'),
      row('secondaryCta', '<a href="/people"></a>'),
    ]);
    assert.equal(block.querySelector('.image-composition-ctas'), null);
  });

  it('moves the editor instrumentation to the elements that show the fields', async () => {
    const block = await render(
      ['<div><div>title</div><div data-aue-prop="title" data-aue-type="text">Title</div></div>'],
      { editor: true },
    );
    const title = block.querySelector('.image-composition-title');
    assert.equal(title.dataset.aueProp, 'title');
    assert.equal(title.dataset.aueType, 'text');
  });
});

describe('image-composition decorate: photos', () => {
  it('places at most nine photos in authoring order, clockwise from the top left', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const block = await render([row('title', 'Title'), ...items(10)]);
    const placed = [...block.querySelectorAll('.image-composition-collage .image-composition-item[data-slot]')];
    assert.deepEqual(placed.map((el) => el.dataset.slot), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    assert.deepEqual(placed.map((el) => el.querySelector('img').alt), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Photo ${n}`));
    // item > parallax layer > float layer > picture
    assert.ok(placed[0].querySelector(':scope > .image-composition-parallax > .image-composition-float > picture > img'));
    assert.equal(block.querySelectorAll('img[alt="Photo 10"]').length, 0);
    assert.equal(block.querySelector('.image-composition-unplaced'), null);
    assert.match(warn.mock.calls.map((call) => call.arguments[0]).join(' '), /1 beyond nine/);
    assert.ok(block.classList.contains('has-photos'));
  });

  it('skips items without an image', async (t) => {
    t.mock.method(console, 'warn', () => {});
    const block = await render([item(1), '<div><div>Just text, no image</div></div>', item(2)]);
    assert.deepEqual(
      [...block.querySelectorAll('.image-composition-item[data-slot]')].map((el) => el.querySelector('img').alt),
      ['Photo 1', 'Photo 2'],
    );
  });

  it('in the editor, counts fewer than nine photos and lists the items that cannot be shown', async () => {
    const block = await render([...items(4), '<div><div><p></p></div></div>'], { editor: true });
    const unplaced = block.querySelector('.image-composition-unplaced');
    assert.equal(
      unplaced.querySelector('.image-composition-count').textContent,
      'Collage images: 4 of 9 added. Add 5 more; the design has 9.',
    );
    assert.equal(unplaced.firstElementChild.classList.contains('image-composition-count'), true);
    assert.match(unplaced.querySelector('.is-unplaced').textContent, /add an image/);
  });

  it('in the editor, shows no count with nine photos', async () => {
    const block = await render(items(9), { editor: true });
    assert.equal(block.querySelector('.image-composition-unplaced'), null);
  });

  it('lets the block Image color win over each item treatment', async () => {
    const perImage = await render([item(1, 'normal'), item(2, 'black-white'), item(3)]);
    assert.deepEqual(
      [...perImage.querySelectorAll('.image-composition-item[data-slot]')].map((el) => el.classList.contains('is-black-white')),
      [false, true, true],
    );
    const allBlackWhite = await render([row('imageColour', 'images-black-white'), item(1, 'normal'), item(2)]);
    assert.ok([...allBlackWhite.querySelectorAll('.image-composition-item[data-slot]')].every((el) => el.classList.contains('is-black-white')));
    const allColour = await render([row('imageColour', 'images-normal'), item(1, 'black-white')]);
    assert.equal(allColour.querySelector('.is-black-white'), null);
  });
});

describe('image-composition decorate: background and classes', () => {
  it('sets the theme, background and image classes', async () => {
    const green = await render([row('backgroundColor', 'bg-dark-green'), item(1)]);
    ['theme-dark', 'bg-dark-green', 'has-photos'].forEach((name) => assert.ok(green.classList.contains(name), name));
    const light = await render([row('colorMode', 'mode-light'), row('title', 'Title')]);
    assert.ok(light.classList.contains('theme-light'));
    assert.equal(light.classList.contains('theme-dark'), false);
    assert.equal(light.classList.contains('has-photos'), false);
  });

  it('renders Dark Blue and Navy in Dark mode, and a saved Grey or Light in Light mode', async () => {
    const darkBlue = await render([row('backgroundColor', 'bg-dark-blue'), row('title', 'Title')]);
    ['theme-dark', 'bg-dark-blue'].forEach((name) => assert.ok(darkBlue.classList.contains(name), name));
    const navy = await render([row('backgroundColor', 'bg-navy-color'), row('title', 'Title')]);
    ['theme-dark', 'bg-navy-color'].forEach((name) => assert.ok(navy.classList.contains(name), name));
    const grey = await render([row('backgroundColor', 'bg-grey'), row('title', 'Title')]);
    assert.ok(grey.classList.contains('theme-light'));
    assert.equal(grey.classList.contains('bg-grey'), false);
    const light = await render([row('backgroundColor', 'bg-light'), row('title', 'Title')]);
    assert.ok(light.classList.contains('theme-light'));
    assert.equal(light.classList.contains('bg-light'), false);
    // Mode is a setting, not a collage image
    const mode = await render([row('colorMode', 'mode-light'), item(1)]);
    assert.equal(mode.querySelectorAll('.image-composition-item[data-slot]').length, 1);
  });

  it('reads CTA background color as a setting, not as a collage image', async () => {
    const block = await render([row('ctaBackgroundColor', 'cta-bg-dark'), row('title', 'Title'), item(1)]);
    assert.ok(block.classList.contains('cta-bg-dark'));
    assert.equal(block.querySelectorAll('.image-composition-item[data-slot]').length, 1);
  });

  it('builds the background image under its overlay, and a decorative texture', async () => {
    const block = await render([
      row('backgroundImage', '<picture><img src="/media/background.jpg" alt=""></picture>'),
      row('textureImage', '<picture><img src="/media/texture.png" alt=""></picture>'),
      item(1),
    ]);
    assert.ok(block.classList.contains('has-background-image'));
    const layers = [...block.querySelector('.image-composition-backdrop').children].map((el) => el.className);
    assert.deepEqual(layers, ['image-composition-background', 'image-composition-overlay', 'image-composition-texture']);
    assert.equal(block.querySelector('.image-composition-texture').getAttribute('aria-hidden'), 'true');
    assert.equal(block.querySelector('.image-composition-background').getAttribute('aria-hidden'), 'true');
  });
});

describe('image-composition decorate: motion', () => {
  it('adds a pause / play button for the zig-zag modes that pauses and plays again', async () => {
    const block = await render([row('imageAnimation', 'images-zigzag-parallax'), ...items(3)]);
    const button = block.querySelector('button.image-composition-toggle');
    assert.equal(button.type, 'button');
    assert.equal(button.getAttribute('aria-label'), 'Pause animation');
    button.click();
    assert.ok(block.classList.contains('is-paused'));
    assert.equal(button.getAttribute('aria-label'), 'Play animation');
    button.click();
    assert.equal(block.classList.contains('is-paused'), false);
    assert.equal(button.getAttribute('aria-label'), 'Pause animation');
    // DOM order: the button follows the content (the CTAs) and comes before the photos
    const order = [...block.children].map((el) => el.className.split(' ')[0]);
    assert.deepEqual(order, ['image-composition-backdrop', 'image-composition-content', 'button', 'image-composition-collage']);
  });

  it('adds no button without the zig-zag or without photos', async () => {
    const parallax = await render([row('imageAnimation', 'images-parallax'), ...items(3)]);
    assert.equal(parallax.querySelector('.image-composition-toggle'), null);
    const still = await render(items(3));
    assert.equal(still.querySelector('.image-composition-toggle'), null);
    const empty = await render([row('imageAnimation', 'images-float'), row('title', 'Title')]);
    assert.equal(empty.querySelector('.image-composition-toggle'), null);
  });

  it('plays the Animation type on page load when the trigger asks for it', async () => {
    const block = await render(items(2), { classes: 'animate-fade-up motion-on-load' });
    block.classList.add('animate-ready'); // as scripts.js setupBlockAnimation does after decorate
    await nextFrames();
    assert.ok(block.classList.contains('animate-in'));
  });

  it('leaves the default trigger, reduced motion and the editor to the site animation', async () => {
    const onScroll = await render(items(2), { classes: 'animate-fade-up' });
    onScroll.classList.add('animate-ready');
    await nextFrames();
    assert.equal(onScroll.classList.contains('animate-in'), false);

    media.reducedMotion = true;
    const reduced = await render(items(2), { classes: 'animate-fade-up motion-on-load' });
    reduced.classList.add('animate-ready');
    await nextFrames();
    assert.equal(reduced.classList.contains('animate-in'), false);

    media.reducedMotion = false;
    const editor = await render(items(2), { classes: 'animate-fade-up motion-on-load', editor: true });
    editor.classList.add('animate-ready');
    await nextFrames();
    assert.equal(editor.classList.contains('animate-in'), false);
  });
});

describe('image-composition decorate: settings rows', () => {
  it('reads keys however they are written and ignores retired properties', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const block = await render([
      row('Primary CTA text', 'Find a role'),
      row('primary-cta', '<a href="/careers">/careers</a>'),
      row('eyebrow', 'Saved before the eyebrow was removed'),
      row('titleHidden', 'true'),
      row('primaryCtaShape', 'rectangle'),
    ]);
    assert.equal(block.querySelector('.image-composition-ctas a').textContent, 'Find a role');
    assert.equal(block.querySelectorAll('.image-composition-item').length, 0);
    assert.equal(block.textContent.includes('Saved before the eyebrow'), false);
    assert.equal(warn.mock.callCount(), 0);
  });

  it('takes the heading level from the title cell when no Title type is set', async () => {
    const h4 = await render([row('title', '<h4>Careers</h4>')]);
    assert.equal(h4.querySelector('.image-composition-title').tagName, 'H4');
    const h6 = await render([row('title', '<h6>Careers</h6>')]);
    assert.equal(h6.querySelector('.image-composition-title').tagName, 'H5');
    const plain = await render([row('title', 'Careers'), row('titleWeight', 'title-regular')]);
    const title = plain.querySelector('.image-composition-title');
    assert.equal(title.tagName, 'H2');
    assert.ok(title.classList.contains('title-regular'));
  });

  it('uses the link text when no CTA text is authored', async () => {
    const block = await render([row('primaryCta', '<a href="/careers">Find a role</a>')]);
    const link = block.querySelector('.image-composition-ctas a');
    assert.equal(link.querySelector('.image-composition-cta-label'), null);
    assert.equal(link.textContent, 'Find a role');
  });

  it('moves the CTA text instrumentation to its label and the link instrumentation to the link', async () => {
    const block = await render([
      '<div><div>primaryCtaText</div><div data-aue-prop="primaryCtaText">Find a role</div></div>',
      '<div><div>primaryCta</div><div data-aue-prop="primaryCta"><a href="/careers">/careers</a></div></div>',
    ], { editor: true });
    const link = block.querySelector('.image-composition-ctas a');
    assert.equal(link.dataset.aueProp, 'primaryCta');
    assert.equal(link.querySelector('.image-composition-cta-label').dataset.aueProp, 'primaryCtaText');
  });

  it('leaves out an empty description and applies Body Large', async () => {
    const empty = await render([row('title', 'Title'), row('description', '<p> </p>')]);
    assert.equal(empty.querySelector('.image-composition-description'), null);
    const large = await render([row('description', '<p>Text</p>'), row('descriptionSize', 'title-18')]);
    assert.ok(large.querySelector('.image-composition-description').classList.contains('title-18'));
  });
});

describe('image-composition decorate: images', () => {
  it('optimizes same-origin photos, keeps their size and loads them lazily', async () => {
    const block = await render(['<div><div><picture><img src="/media/photo-1.jpg" alt="Photo 1" width="800" height="600"></picture></div></div>']);
    const picture = block.querySelector('.image-composition-item picture');
    const img = picture.querySelector('img');
    assert.ok(picture.querySelectorAll('source').length > 0);
    assert.match(img.getAttribute('src'), /\/media\/photo-1\.jpg\?width=\d+&format=/);
    assert.equal(img.getAttribute('loading'), 'lazy'); // set as an attribute by aem.js
    assert.equal(img.getAttribute('width'), '800');
    assert.equal(img.getAttribute('height'), '600');
  });

  it('shows a linked AEM Assets image as it is, with the alt text from its own cell', async () => {
    const href = 'https://delivery-p1-e1.adobeaemcloud.com/adobe/assets/urn:aaid:aem:1/as/photo';
    const block = await render([`<div><div><a href="${href}">photo</a></div><div>Colleagues at work</div></div>`]);
    const picture = block.querySelector('.image-composition-item[data-slot="1"] picture');
    const img = picture.querySelector('img');
    assert.equal(img.getAttribute('src'), href);
    assert.equal(img.alt, 'Colleagues at work');
    assert.equal(img.loading, 'lazy');
    assert.equal(picture.querySelectorAll('source').length, 0);
  });

  it('counts a link to a page as a missing image', async () => {
    const block = await render(['<div><div><a href="/careers">Careers</a></div></div>', ...items(9)], { editor: true });
    assert.equal(block.querySelectorAll('.image-composition-item[data-slot]').length, 9);
    const unplaced = block.querySelector('.image-composition-unplaced');
    assert.match(unplaced.querySelector('.is-unplaced').textContent, /add an image/);
    assert.equal(unplaced.querySelector('.image-composition-count'), null);
  });

  it('flags images beyond nine in the editor', async () => {
    const block = await render(items(11), { editor: true });
    const notes = [...block.querySelectorAll('.image-composition-unplaced .is-unplaced')].map((el) => el.textContent);
    assert.equal(notes.length, 2);
    notes.forEach((note) => assert.match(note, /only the first 9 images are shown/));
  });

  it('describes the background image when it has alt text', async () => {
    const block = await render([
      row('backgroundImage', '<picture><img src="/media/background.jpg" alt=""></picture>'),
      row('backgroundImageAlt', 'Our campus at dusk'),
    ]);
    const background = block.querySelector('.image-composition-background');
    assert.equal(background.querySelector('img').alt, 'Our campus at dusk');
    assert.equal(background.hasAttribute('aria-hidden'), false);
  });
});

describe('image-composition decorate: motion wiring', () => {
  it('pauses the zig-zag while the block is off screen', async () => {
    const block = await render([row('imageAnimation', 'images-float'), ...items(3)]);
    assert.equal(observersOf(block).length, 1);
    intersect(block, false);
    assert.ok(block.classList.contains('is-offscreen'));
    intersect(block, true);
    assert.equal(block.classList.contains('is-offscreen'), false);
  });

  it('moves the photos with the scroll fallback while on screen, and catches up after a pause', async () => {
    const block = await render([row('imageAnimation', 'images-zigzag-parallax'), ...items(3)]);
    const progress = () => block.style.getPropertyValue('--image-composition-parallax-progress');
    const at = (top) => { block.getBoundingClientRect = () => ({ top, height: 400 }); };
    const expected = (top) => scrollProgress(top, 400, window.innerHeight).toFixed(4);

    at(0);
    intersect(block, true); // starts listening
    await nextFrames();
    assert.equal(progress(), expected(0));

    block.querySelector('.image-composition-toggle').click(); // pause
    at(400);
    window.dispatchEvent(new window.Event('scroll'));
    await nextFrames();
    assert.equal(progress(), expected(0), 'paused: the photos stay where they are');

    block.querySelector('.image-composition-toggle').click(); // play
    await nextFrames();
    assert.equal(progress(), expected(400), 'playing again: caught up with the scroll');
    assert.notEqual(expected(0), expected(400));

    intersect(block, false); // stops listening
    at(-200);
    window.dispatchEvent(new window.Event('scroll'));
    await nextFrames();
    assert.equal(progress(), expected(400), 'off screen: no more updates');
  });

  it('sets up no scroll fallback where it is not needed', async () => {
    media.nativeScrollTimeline = true;
    const native = await render([row('imageAnimation', 'images-parallax'), ...items(3)]);
    assert.equal(observersOf(native).length, 0, 'native scroll-driven animations');

    media.nativeScrollTimeline = false;
    media.reducedMotion = true;
    const reduced = await render([row('imageAnimation', 'images-parallax'), ...items(3)]);
    assert.equal(observersOf(reduced).length, 0, 'reduced motion');

    media.reducedMotion = false;
    const editor = await render([row('imageAnimation', 'images-parallax'), ...items(3)], { editor: true });
    assert.equal(observersOf(editor).length, 0, 'editor');

    const still = await render(items(3));
    assert.equal(observersOf(still).length, 0, 'no animation');

    const noPhotos = await render([row('imageAnimation', 'images-parallax'), row('title', 'Title')]);
    assert.equal(observersOf(noPhotos).length, 0, 'no photos');
  });
});
