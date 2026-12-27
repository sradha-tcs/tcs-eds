/*
 * Columns Container sections: the page-level step of the Columns Container
 * (blocks/tcs-containers/columns-container/_columns-container.json, a section
 * type next to the Proxy Section).
 *
 * Edge Delivery has no blocks inside blocks, so a Columns Container is a
 * section: its Column Break items and the components after them are ordinary
 * section content. This step wraps that content in one synthetic
 * "columns-container" block, which columns-container.js then groups into
 * columns. The Layout values (section properties) become block classes.
 *
 * Integration points (the only calls into this file):
 *   scripts/scripts.js         decorateMain(), after decorateProxySections(main)
 *   scripts/editor-support.js  section update, after decorateProxySections(parent)
 *
 * Idempotent: a section that already has its columns-container wrapper is skipped.
 */
import { decorateBlock, toClassName } from '../../../scripts/aem.js';

/** section property (data attribute) → block class prefix */
const LAYOUT = [
  ['columnsperrow', 'per-row'],
  ['columnsgap', 'gap'],
  ['columnsalign', 'align'],
  ['columnsfrom', 'from'],
];

/** Animation options the synthetic block accepts (shared block options, block-options.css) */
const ANIMATION = /^animate-[a-z-]+$/;

/**
 * Whether a section is a Columns Container: the editor names its model; published
 * pages carry its Layout values (the definition sets defaults for all four).
 * @param {Element} section A decorated section
 * @returns {boolean}
 */
export function isColumnsSection(section) {
  return section.dataset.aueModel === 'columns-container'
    || LAYOUT.some(([key]) => key in section.dataset);
}

/**
 * The classes of the synthetic block: the Layout values plus the section's
 * container options (Animation, Hide).
 * @param {DOMStringMap} data The section's data attributes
 * @returns {string[]}
 */
export function columnsClasses(data) {
  const classes = LAYOUT
    .filter(([key]) => data[key]?.trim())
    .map(([key, prefix]) => `${prefix}-${toClassName(data[key])}`);
  const animation = toClassName(data.containeranimation || '');
  if (ANIMATION.test(animation) && animation !== 'animate-none') classes.push(animation);
  if ((data.containerhide || '').trim().toLowerCase() === 'true') classes.push('hide-block');
  return classes;
}

/**
 * Wraps the content of every Columns Container section in a columns-container block.
 * @param {Element} container The main element, or the parent of re-rendered sections
 */
export default function buildColumnsSections(container) {
  container.querySelectorAll(':scope > .section').forEach((section) => {
    if (!isColumnsSection(section)) return;
    if (section.querySelector(':scope > .columns-container-wrapper')) return;

    section.classList.add('columns-container-section');
    const contents = [...section.children].filter((el) => !el.matches('.section-background'));
    const block = document.createElement('div');
    block.classList.add('columns-container', ...columnsClasses(section.dataset));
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
