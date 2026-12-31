/*
 * Gen Carousel sections: the page-level step of the Gen Carousel
 * (blocks/tcs-containers/gen-carousel/_gen-carousel.json, a section type next to
 * the Proxy Section, like the Columns Container).
 *
 * Edge Delivery has no blocks inside blocks, so a Gen Carousel is a section: the
 * components authored in it are ordinary section content. This step wraps that
 * content in one synthetic "gen-carousel" block, whose children become the slides
 * (gen-carousel.js). The carousel's section properties become block classes and
 * data the block reads.
 *
 * Integration points (the only calls into this file):
 *   scripts/scripts.js         decorateMain(), after buildColumnsSections(main)
 *   scripts/editor-support.js  section update, after buildColumnsSections(parent)
 *
 * Idempotent: a section that already has its gen-carousel wrapper is skipped.
 */
import { decorateBlock, toClassName } from '../../../scripts/aem.js';

/** Section properties (lower-case data attributes) whose value becomes a block class */
const CLASS_PROPERTIES = ['scrollbehavior', 'scrollmode', 'arrownavigationstyle'];
const WIDTHS = ['full-width', 'fixed-width'];
// same pattern as the Anchor ID field's validation in _gen-carousel.json
const ANCHOR = /^anchor-[a-z0-9][a-z0-9-]*$/;

/**
 * Whether a section is a Gen Carousel: the editor names its model; published pages
 * carry its Scroll behaviour and Scroll mode (the definition sets defaults for both).
 * @param {DOMStringMap|Object<string, string>} data The section's data attributes
 * @returns {boolean}
 */
export function isGenCarouselData(data) {
  return data.aueModel === 'gen-carousel' || 'scrollbehavior' in data || 'scrollmode' in data;
}

/**
 * The synthetic block's settings, from the section properties.
 * @param {DOMStringMap|Object<string, string>} data The section's data attributes
 * @returns {{classes: string[], width: string, anchor: string, interval: string, label: string}}
 *   classes: block classes; width: section/block width class ('' if unknown);
 *   anchor: valid Anchor ID or ''; interval: autoplay seconds as authored; label: accessible name
 */
export function genCarouselConfig(data) {
  const classes = CLASS_PROPERTIES
    .map((key) => toClassName(data[key] || ''))
    .filter(Boolean);
  const width = toClassName(data.sectionwidth || '');
  if (WIDTHS.includes(width)) classes.push(width);
  if ((data.containerhide || '').trim().toLowerCase() === 'true') classes.push('hide-block');
  const anchor = (data.containeranchor || '').trim();
  return {
    classes,
    width: WIDTHS.includes(width) ? width : '',
    anchor: ANCHOR.test(anchor) ? anchor : '',
    interval: (data.carouselinterval || '').trim(),
    label: (data.carouselarialabel || '').trim(),
  };
}

/**
 * Wraps the content of every Gen Carousel section in a gen-carousel block.
 * @param {Element} container The main element, or the parent of re-rendered sections
 */
export default function buildGenCarouselSections(container) {
  container.querySelectorAll(':scope > .section').forEach((section) => {
    if (!isGenCarouselData(section.dataset)) return;
    if (section.querySelector(':scope > .gen-carousel-wrapper')) return;

    section.classList.add('gen-carousel-section');
    const contents = [...section.children].filter((el) => !el.matches('.section-background'));
    const {
      classes, width, anchor, interval, label,
    } = genCarouselConfig(section.dataset);
    // the section layout rules (global.css) read the width from the section
    if (width) section.classList.add(width);
    if (anchor && !section.id) {
      if (document.getElementById(anchor)) {
        // eslint-disable-next-line no-console
        console.warn(`[gen-carousel] Anchor ID "${anchor}" is already used on the page; ignored.`);
      } else {
        section.id = anchor;
      }
    }
    const block = document.createElement('div');
    block.classList.add('gen-carousel', ...classes);
    if (interval) block.dataset.carouselInterval = interval;
    if (label) block.setAttribute('aria-label', label);
    const wrapper = document.createElement('div');
    wrapper.append(block);
    section.append(wrapper);
    // decorated while empty: decorateBlock() would otherwise treat the content as its cells
    decorateBlock(block);

    // decorateBlocks() only finds blocks directly in a section: decorate the nested ones here
    contents.forEach((content) => {
      const child = content.firstElementChild;
      if (!content.classList.contains('default-content-wrapper') && child?.className) {
        decorateBlock(child);
      }
      block.append(content);
    });
  });
}
