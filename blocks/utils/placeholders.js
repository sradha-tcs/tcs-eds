/*
 * UI labels for blocks. Callers get a lookup function:
 *   const t = await getPlaceholders();
 *   t('slideOf', '{n} of {total}', { n: 1, total: 3 }) // "1 of 3"
 * Returns a FUNCTION, not a label object: gen-carousel.js calls t(...) and fails with
 * "t is not a function" against the earlier object version.
 * TODO(localisation): the labels are English defaults until the site has authored
 * placeholders; load them here (one fetch, cached) and keep the same function (JS-11).
 */

const DEFAULTS = {
  carousel: 'Carousel',
  carouselRole: 'carousel',
  slideRole: 'slide',
  slideOf: '{n} of {total}',
  viewAll: 'View all',
  pauseSlides: 'Pause slides',
  playSlides: 'Play slides',
  previousSlide: 'Previous slide',
  nextSlide: 'Next slide',
  showSlide: 'Show slide {n} of {total}',
};

/**
 * Fills {name} tokens from values; unknown tokens stay as written.
 * @param {string} text
 * @param {Object<string, string|number>} [values]
 * @returns {string}
 */
export function fillPlaceholder(text, values = {}) {
  return String(text).replace(/\{(\w+)\}/g, (token, name) => (name in values ? String(values[name]) : token));
}

/**
 * The label lookup: key → label (the caller's fallback when the key is unknown),
 * with {name} tokens filled from values.
 * @returns {Promise<(key: string, fallback?: string, values?: object) => string>}
 */
export function getPlaceholders() {
  const t = (key, fallback = key, values = {}) => fillPlaceholder(
    DEFAULTS[key] ?? fallback,
    values,
  );
  return Promise.resolve(t);
}
