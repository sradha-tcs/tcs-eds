/*
 * Carousel configuration: pure functions (no DOM) used by carousel.js and the unit
 * tests (test/blocks/tcs-content/carousel/). Keep in sync with the options of
 * "Automatic rotation" (classes_autoplay) in _carousel.json.
 */

/** "Automatic rotation" option class -> delay between slides, in ms. */
export const AUTOPLAY_INTERVALS = {
  'autoplay-off': 0,
  'autoplay-5s': 5000,
  'autoplay-8s': 8000,
  'autoplay-12s': 12000,
};

/**
 * TODO(localisation): no authored source for control labels exists yet; replace
 * these with placeholders once the site has them (JS-11).
 */
export const LABELS = {
  carousel: 'Carousel',
  slide: 'slide',
  slideOf: (number, total) => `${number} of ${total}`,
  previous: 'Previous slide',
  next: 'Next slide',
  picker: 'Choose a slide',
  goTo: (number) => `Slide ${number}`,
  stop: 'Stop automatic slide show',
  start: 'Start automatic slide show',
  status: (number, total, title) => `Slide ${number} of ${total}${title ? `: ${title}` : ''}`,
};

/**
 * The autoplay delay chosen by the author, from the block's classes.
 * Unknown or missing values mean off.
 * @param {Iterable<string>} classNames The block's classes
 * @returns {number} Delay in ms; 0 = no automatic rotation
 */
export function autoplayInterval(classNames) {
  const found = [...classNames].find((name) => name in AUTOPLAY_INTERVALS);
  return found ? AUTOPLAY_INTERVALS[found] : 0;
}

/**
 * Wraps an index into 0..count-1, so "next" after the last slide is the first
 * and "previous" before the first is the last.
 * @param {number} index Any integer
 * @param {number} count Number of slides (> 0)
 * @returns {number}
 */
export function wrapIndex(index, count) {
  if (!count) return 0;
  return ((index % count) + count) % count;
}

/**
 * Whether an image URL can get optimised renditions (createOptimizedPicture): site
 * media (/media_… on any host of this site) and same-origin assets. Other hosts are
 * used as delivered. Same rule as imageSources() in proxy-section.js.
 * @param {string} src Image URL, absolute or relative
 * @param {string} origin The page origin (window.location.origin)
 * @returns {boolean}
 */
export function canOptimizeImage(src, origin) {
  try {
    const url = new URL(src, origin);
    return url.pathname.startsWith('/media_') || url.origin === origin;
  } catch (e) {
    return false;
  }
}

/**
 * Whether automatic rotation should run at start.
 * @param {object} options
 * @param {number} options.interval Delay from autoplayInterval()
 * @param {number} options.slideCount Number of slides
 * @param {boolean} options.reducedMotion Visitor prefers reduced motion
 * @param {boolean} options.editor Page is open in Universal Editor
 * @returns {boolean}
 */
export function shouldAutoplay({
  interval, slideCount, reducedMotion, editor,
}) {
  return interval > 0 && slideCount > 1 && !reducedMotion && !editor;
}
