/*
 * Columns Container sections: the page-level steps of the Columns Container
 * (blocks/tcs-containers/columns-container/_columns-container.json, a section
 * type next to the Proxy Section, with its own Content, Layout and Additional tabs).
 *
 * Edge Delivery has no blocks inside blocks, so a Columns Container is a
 * section: its Column Break items and the components after them are ordinary
 * section content. buildColumnsSections() wraps that content in one synthetic
 * "columns-container" block, which columns-container.js then groups into
 * columns. The Layout values and the Additional options become block classes;
 * the Content values (BG Color, Width Type, Background Image) style the section.
 * Which values become which classes: columns-config.js.
 *
 * Integration points (the only calls into this file):
 *   scripts/scripts.js         decorateMain(): prepareColumnsSections(main) before
 *                              decorateSections(main), buildColumnsSections(main)
 *                              after decorateProxySections(main)
 *   scripts/editor-support.js  section update: the same two steps around
 *                              decorateSections(parent) / decorateProxySections(parent)
 *
 * The Proxy Section decorator skips these sections (.columns-container-section),
 * so none of its fields or defaults apply; only its background image layer
 * (decorateBackgroundImage) is reused.
 *
 * Idempotent: a section that already has its columns-container wrapper is skipped.
 */
import { decorateBlock, toClassName } from '../../../scripts/aem.js';
import { decorateBackgroundImage } from '../../tcs-proxy/proxy-section/proxy-section.js';
import {
  LAYOUT, backgroundImageOf, columnsClasses, hasLayout, sectionClasses,
} from './columns-config.js';

export { columnsClasses };

/**
 * Whether a section is a Columns Container: marked by prepareColumnsSections(),
 * or named by the editor, or carrying Layout values.
 * @param {Element} section A decorated section
 * @returns {boolean}
 */
export function isColumnsSection(section) {
  return section.classList.contains('columns-container-section')
    || section.dataset.aueModel === 'columns-container'
    || hasLayout(section.dataset);
}

/**
 * Runs before decorateSections(), which reads only the section-metadata rows and
 * then removes the element. Marks Columns Container sections, so the Proxy Section
 * decorator skips them, and keeps what would be lost: classes on the
 * section-metadata element (the classes_* fields of the Additional tab, if AEM
 * renders them as classes) and the alt text when it comes on the image itself
 * (backgroundImageAlt collapsed into the Background Image cell).
 * @param {Element} container The main element, or the parent of re-rendered sections
 */
export function prepareColumnsSections(container) {
  container.querySelectorAll(':scope > div:not([data-section-status])').forEach((section) => {
    const meta = section.querySelector(':scope > div.section-metadata');
    const rows = meta ? [...meta.children] : [];
    const keyOf = (row) => toClassName(row.firstElementChild?.textContent || '');
    const isColumns = section.dataset.aueModel === 'columns-container'
      || rows.some((row) => Object.hasOwn(LAYOUT, keyOf(row)));
    if (!isColumns) return;

    section.classList.add('columns-container-section');
    if (!meta) return;
    const options = [...meta.classList].filter((name) => name !== 'section-metadata');
    if (options.length) section.dataset.columnsOptions = options.join(' ');
    const alt = rows.find((row) => keyOf(row) === 'backgroundimage')
      ?.querySelector('img')?.getAttribute('alt')?.trim();
    if (alt && !rows.some((row) => keyOf(row) === 'backgroundimagealt')) {
      section.dataset.backgroundimagealt = alt;
    }
  });
}

/**
 * Wraps the content of every Columns Container section in a columns-container
 * block and applies the section's Content properties.
 * @param {Element} container The main element, or the parent of re-rendered sections
 */
export default function buildColumnsSections(container) {
  const firstSection = document.querySelector('body > main > .section');
  container.querySelectorAll(':scope > .section').forEach((section) => {
    if (!isColumnsSection(section)) return;
    if (section.querySelector(':scope > .columns-container-wrapper')) return;

    section.classList.add('columns-container-section', ...sectionClasses(section.dataset));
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

    // the first section's image may be the LCP element: load it now
    const image = backgroundImageOf(section.dataset);
    if (image) decorateBackgroundImage(section, image, section === firstSection);
  });
}
