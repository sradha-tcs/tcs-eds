/*
 * Gen Carousel sections: the page-level step of the Gen Carousel
 * (blocks/tcs-containers/gen-carousel/_gen-carousel.json, a section type next to
 * the Proxy Section, like the Columns Container).
 *
 * Edge Delivery has no blocks inside blocks, so a Gen Carousel is a section: the
 * components authored in it are ordinary section content. This step wraps that
 * content in one synthetic "gen-carousel" block, whose children become the slides
 * (gen-carousel.js). The carousel's section properties become block classes and
 * data the block reads. The Additional properties become the standard block option
 * classes (anchor-*, hide-block, animate-*, padding-*, margin-*), which loadBlock()
 * and styles/block-options.css handle as for any block.
 *
 * Integration points (the only calls into this file):
 *   scripts/scripts.js         decorateMain(), after buildColumnsSections(main)
 *   scripts/editor-support.js  section update, after buildColumnsSections(parent)
 *
 * Each authored component is one slide: default content is split per component
 * (componentGroups()), each block is a slide.
 *
 * Idempotent: a section that already has its gen-carousel wrapper is skipped.
 */
import { decorateBlock, toClassName } from '../../../scripts/aem.js';

/** Section properties (lower-case data attributes) whose value becomes a block class */
const CLASS_PROPERTIES = ['scrollbehavior', 'scrollmode', 'arrownavigationstyle'];
const WIDTHS = ['full-width', 'fixed-width'];
/** Style (background colour) values; the dark ones also switch the section to theme-dark */
const BACKGROUNDS = ['bg-grey', 'bg-dark', 'bg-dark-green', 'bg-navy-color'];
const DARK_BACKGROUNDS = ['bg-dark', 'bg-dark-green', 'bg-navy-color'];
// same pattern as the standard Anchor ID field (models/_additional-properties.json)
const ANCHOR = /^anchor-[a-z0-9]+(-[a-z0-9]+)*$/;
/*
 * Additional properties: section property -> the standard block option class it sets
 * (styles/block-options.css, loadBlock() in scripts.js). Values are the standard
 * options' values; the "*-default" and "animate-none" values add nothing.
 */
const OPTION_PROPERTIES = {
  containeranimation: /^animate-(?!none$)[a-z-]+$/,
  containerpaddingleft: /^padding-left-(?!default$)[a-z0-9-]+$/,
  containerpaddingright: /^padding-right-(?!default$)[a-z0-9-]+$/,
  containerpaddingtop: /^padding-top-(?!default$)[a-z0-9-]+$/,
  containerpaddingbottom: /^padding-bottom-(?!default$)[a-z0-9-]+$/,
  containermarginleft: /^margin-left-(?!default$)[a-z0-9-]+$/,
  containermarginright: /^margin-right-(?!default$)[a-z0-9-]+$/,
  containermargintop: /^margin-top-(?!default$)[a-z0-9-]+$/,
  containermarginbottom: /^margin-bottom-(?!default$)[a-z0-9-]+$/,
};

/**
 * Whether a section is a Gen Carousel: the editor names its model; published pages
 * carry its Scroll Behavior and Scroll Type (the definition sets defaults for both).
 * @param {DOMStringMap|Object<string, string>} data The section's data attributes
 * @returns {boolean}
 */
export function isGenCarouselData(data) {
  return data.aueModel === 'gen-carousel' || 'scrollbehavior' in data || 'scrollmode' in data;
}

/**
 * The synthetic block's settings, from the section properties.
 * @param {DOMStringMap|Object<string, string>} data The section's data attributes
 * @param {string[]} [sectionClasses] The section's classes: decorateSections() turns
 *   the Style property into classes instead of a data attribute
 * @returns {{classes: string[], width: string, background: string, dark: boolean,
 *   interval: string, label: string}}
 *   classes: block classes (behaviour, width and the standard Additional properties:
 *   anchor-*, hide-block, animate-*, padding-*, margin-*); width: width class ('' if
 *   unknown); background: Style class ('' for Default); dark: whether the background
 *   needs light text; interval: autoplay seconds as authored; label: accessible name
 */
export function genCarouselConfig(data, sectionClasses = []) {
  const classes = CLASS_PROPERTIES
    .map((key) => toClassName(data[key] || ''))
    .filter(Boolean);
  const width = toClassName(data.sectionwidth || '');
  if (WIDTHS.includes(width)) classes.push(width);
  const anchor = (data.containeranchor || '').trim();
  if (ANCHOR.test(anchor)) classes.push(anchor);
  if ((data.containerhide || '').trim().toLowerCase() === 'true') classes.push('hide-block');
  Object.entries(OPTION_PROPERTIES).forEach(([key, pattern]) => {
    const value = (data[key] || '').trim();
    if (pattern.test(value)) classes.push(value);
  });
  const style = [
    ...(data.style || '').split(',').map((name) => toClassName(name)),
    ...sectionClasses,
  ];
  const background = BACKGROUNDS.find((name) => style.includes(name)) || '';
  return {
    classes,
    width: WIDTHS.includes(width) ? width : '',
    background,
    dark: DARK_BACKGROUNDS.includes(background),
    interval: (data.carouselinterval || '').trim(),
    label: (data.carouselarialabel || '').trim(),
  };
}

/*
 * One slide per authored component. Edge Delivery puts consecutive default content
 * (Proxy Text, Title, Image, Button) in ONE default-content-wrapper, which would make
 * them one slide: they are split here. In the editor every component carries its
 * resource (data-aue-resource, or data-richtext-resource before decorateRichtext());
 * published pages have no markers, so an image paragraph, a heading and a button
 * paragraph are each a component and consecutive other elements (the paragraphs and
 * lists of one Proxy Text) stay together.
 */
const COMPONENT_MARKERS = '[data-aue-resource], [data-richtext-resource]';

/**
 * The editor resource of the component an element belongs to ('' on published pages).
 * @param {Element} el A child of a default-content-wrapper
 * @returns {string}
 */
function componentResource(el) {
  const marked = el.matches(COMPONENT_MARKERS) ? el : el.querySelector(COMPONENT_MARKERS);
  return marked ? (marked.dataset.aueResource || marked.dataset.richtextResource || '') : '';
}

/**
 * Whether an element is a whole component on its own on a published page: a Proxy Image
 * (a paragraph holding only a picture), a Proxy Title (a heading) or a Proxy Button (a
 * paragraph holding only a bold or italic link, the rule of decorateButtons()).
 * @param {Element} el A child of a default-content-wrapper
 * @returns {boolean}
 */
function isStandaloneComponent(el) {
  if (/^H[1-6]$/.test(el.tagName) || el.tagName === 'PICTURE') return true;
  if (el.tagName !== 'P') return false;
  const only = el.children.length === 1 ? el.firstElementChild : null;
  if (only?.tagName === 'PICTURE' && !el.textContent.trim()) return true;
  const link = el.querySelector('a[href]');
  return !!link?.closest('strong, em') && el.textContent.trim() === link.textContent.trim();
}

/**
 * Groups the children of a default-content-wrapper into one group per component.
 * @param {Element[]} elements The wrapper's children, in order
 * @returns {Element[][]} One array of elements per slide
 */
export function componentGroups(elements) {
  const editor = elements.some((el) => componentResource(el));
  const groups = [];
  let previous = null;
  elements.forEach((el) => {
    let start;
    if (editor) {
      // elements without a marker stay with the component before them
      const resource = componentResource(el);
      start = !groups.length || (!!resource && resource !== previous);
      if (resource) previous = resource;
    } else {
      const standalone = isStandaloneComponent(el);
      start = !groups.length || standalone || previous === 'standalone';
      previous = standalone ? 'standalone' : 'text';
    }
    if (start) groups.push([]);
    groups[groups.length - 1].push(el);
  });
  return groups;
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
      classes, width, dark, interval, label,
    } = genCarouselConfig(section.dataset, [...section.classList]);
    // the section layout rules (global.css) read the width from the section; the
    // Proxy Section decoration may have set its own default width first
    if (width) {
      section.classList.remove(...WIDTHS);
      section.classList.add(width);
    }
    // Style: decorateSections() already set the bg-* class; the dark ones need light text
    if (dark) section.classList.add('theme-dark');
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
      if (content.classList.contains('default-content-wrapper')) {
        // one wrapper (so one slide) per component
        componentGroups([...content.children]).forEach((group) => {
          const slide = document.createElement('div');
          slide.className = content.className;
          slide.append(...group);
          block.append(slide);
        });
        return;
      }
      const child = content.firstElementChild;
      if (child?.className) decorateBlock(child);
      block.append(content);
    });
  });
}
