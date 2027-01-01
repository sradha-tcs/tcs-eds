/*
 * TCS proxy section: TCS enhancements on top of the OOTB EDS section.
 *
 * Runs after the OOTB decorateSections() (scripts/aem.js, unchanged), which has
 * already created the section and its wrappers. The section properties arrive as
 * data attributes on the section. This file only maps the TCS properties to
 * classes and adds the background image layer and the anchor id. See README.md.
 *
 * Integration points (the only calls into this file):
 *   scripts/scripts.js         decorateMain(), after decorateSections(main)
 *   scripts/editor-support.js  section update, after decorateSections(parent)
 *   blocks/tcs-containers/columns-container/columns-sections.js
 *                              decorateBackgroundImage() for Columns Container sections
 */
import { createOptimizedPicture } from '../../../scripts/aem.js';
import {
  SECTION_DEFAULTS,
  SECTION_STYLES,
  resolveSectionConfig,
  toAnchorId,
} from './section-config.js';

// same renditions as the OOTB createOptimizedPicture() defaults
const IMAGE_WIDTH_NARROW = 750;
const IMAGE_WIDTH_WIDE = 2000;
const IMAGE_BREAKPOINTS = [
  { media: '(min-width: 600px)', width: String(IMAGE_WIDTH_WIDE) },
  { width: String(IMAGE_WIDTH_NARROW) },
];

// idempotency: each section element is enhanced once (the editor replaces the
// element on every update, so a new element is enhanced again)
const enhanced = new WeakSet();

/* eslint-disable no-console */
const warn = (message) => console.warn(`[tcs proxy section] ${message}`);
/* eslint-enable no-console */

/**
 * Anchor name: the section id. Published pages already get it from the delivery
 * pipeline (the property is named "id"); in the editor it arrives as data-id.
 * Normalises it (an optional leading "#" is dropped), keeps it unique (first
 * section wins) and replaces an identical heading id generated from the heading
 * text. Never takes an id another element owns.
 * @param {Element} section The section element
 */
function decorateAnchor(section) {
  const requested = section.id || section.dataset.id;
  if (!requested) return;
  const id = toAnchorId(requested);
  const scope = document.contains(section) ? document : (section.closest('main') || section);
  let owner = id && scope.querySelector(`[id="${id}"]:not(h1, h2, h3, h4, h5, h6)`);

  // editor update: the old copy of this section stays in the page until the new one loads
  const { aueResource } = section.dataset;
  if (owner && owner !== section && aueResource && owner.dataset.aueResource === aueResource) {
    owner.removeAttribute('id');
    owner = null;
  }

  if (!id || (owner && owner !== section)) {
    if (section.id) section.removeAttribute('id');
    warn(id
      ? `Anchor Name "${id}" is used more than once on this page; only the first section gets it.`
      : `Anchor Name "${requested}" has no valid characters and was ignored.`);
    return;
  }
  scope.querySelectorAll(`:is(h1, h2, h3, h4, h5, h6)[id="${id}"]`)
    .forEach((heading) => heading.removeAttribute('id'));
  section.id = id;
}

/**
 * Image URLs: site media (any host of this site, e.g. a prod-host URL on the
 * preview) and same-origin assets get optimised renditions; other URLs are used as is.
 * @param {string} src The image URL from the section property
 * @returns {{optimized: boolean, path: string, narrow: string, wide: string}|null}
 */
function imageSources(src) {
  let url;
  try {
    url = new URL(src, window.location.href);
  } catch (e) {
    return null;
  }
  if (url.pathname.startsWith('/media_') || url.origin === window.location.origin) {
    const base = `${window.location.origin}${url.pathname}`;
    return {
      optimized: true,
      path: url.pathname,
      narrow: `${base}?width=${IMAGE_WIDTH_NARROW}&format=webply&optimize=medium`,
      wide: `${base}?width=${IMAGE_WIDTH_WIDE}&format=webply&optimize=medium`,
    };
  }
  return {
    optimized: false, path: url.href, narrow: url.href, wide: url.href,
  };
}

/** Quoted CSS url() value; quotes, backslashes and line breaks are encoded */
const cssUrl = (value) => `url("${value.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;

/**
 * Background Image. Decorative (no alt text): a CSS background on a layer
 * hidden from assistive technology, set when the section nears the viewport.
 * Meaningful (alt text): a responsive <picture> with the alt text.
 * The section background colour stays underneath as the fallback.
 * Also used by Columns Container sections (columns-sections.js), which have
 * their own image fields but the same background layer.
 * @param {Element} section The section element
 * @param {Object} image The resolved image configuration
 * @param {boolean} eager First section: load now (possible LCP element)
 */
export function decorateBackgroundImage(section, image, eager) {
  if (section.querySelector(':scope > .section-background')) return;
  const sources = imageSources(image.src);
  if (!sources) {
    warn(`Background Image "${image.src}" is not a valid URL and was ignored.`);
    return;
  }

  const layer = document.createElement('div');
  layer.className = 'section-background';

  if (image.alt) {
    let picture;
    if (sources.optimized) {
      picture = createOptimizedPicture(sources.path, image.alt, eager, IMAGE_BREAKPOINTS);
    } else {
      picture = document.createElement('picture');
      const img = document.createElement('img');
      img.src = sources.path;
      img.alt = image.alt;
      img.loading = eager ? 'eager' : 'lazy';
      picture.append(img);
    }
    picture.querySelector('img').classList.add('section-background-image');
    layer.append(picture);
  } else {
    layer.setAttribute('aria-hidden', 'true');
    const load = () => {
      layer.style.setProperty('--section-background-image', cssUrl(sources.narrow));
      layer.style.setProperty('--section-background-image-wide', cssUrl(sources.wide));
    };
    if (eager || !('IntersectionObserver' in window)) {
      load();
    } else {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load();
      }, { rootMargin: '200px 0px' });
      observer.observe(section);
    }
  }

  section.classList.add('has-background-image');
  if (image.overlay) section.classList.add('has-background-overlay');
  section.prepend(layer);
}

/**
 * Applies the TCS section properties to one section.
 * @param {Element} section The section element, already decorated by the OOTB code
 * @param {boolean} eager First section of the page
 */
function enhanceSection(section, eager) {
  const config = resolveSectionConfig(section.dataset);
  config.warnings.forEach(warn);

  section.classList.add(config.sectionWidth);
  if (config.textWidth !== SECTION_DEFAULTS.textWidth) section.classList.add(config.textWidth);
  if (config.sectionStyle) {
    section.classList.add(config.sectionStyle, ...SECTION_STYLES[config.sectionStyle].classes);
  }
  if (config.roundedEdge) section.classList.add('rounded-edge');
  if (config.image) decorateBackgroundImage(section, config.image, eager);
  decorateAnchor(section);
}

/**
 * Enhances every not yet enhanced section of a main element (page, fragment or
 * editor update). Idempotent: safe to call again on the same element.
 * Columns Container sections (marked .columns-container-section before
 * decorateSections, columns-sections.js) have their own properties and are skipped.
 * @param {Element} main The main element
 */
export default function decorateProxySections(main) {
  const firstSection = document.querySelector('body > main > .section');
  main.querySelectorAll(':scope > .section').forEach((section) => {
    if (enhanced.has(section) || section.classList.contains('columns-container-section')) return;
    enhanced.add(section);
    enhanceSection(section, section === firstSection);
  });
}
