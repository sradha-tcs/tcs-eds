/*
 * Columns Container configuration: the section properties (data attributes of a
 * Columns Container section, lower-case keys) turned into section and block
 * classes. Pure (no DOM), so Node can import it (node --test).
 *
 * Every class comes from a controlled list: unknown values are dropped, so no
 * authored text ever becomes a class name.
 *
 *   Content     BG Color, Width Type → section classes; Background Image → layer
 *   Layout      Columns per row, Gap, Vertical alignment, Side by side from → block classes
 *   Additional  shared block options (models/_additional-properties.json) → block classes
 */

/** Layout: section property → block class prefix and its values ("large": tcs-corp desktop) */
export const LAYOUT = {
  columnsperrow: { prefix: 'per-row', values: ['auto', '1', '2', '3', '4'] },
  columnsgap: { prefix: 'gap', values: ['none', 'small', 'medium', 'large', 'xlarge'] },
  columnsalign: { prefix: 'align', values: ['top', 'middle', 'bottom', 'stretch'] },
  columnsfrom: { prefix: 'from', values: ['tablet', 'desktop', 'large'] },
};

/** BG Color value → its section classes; the dark ones switch the colour roles (.theme-dark) */
export const BACKGROUNDS = {
  'bg-grey': [],
  'bg-dark': ['theme-dark'],
  'bg-dark-green': ['theme-dark'],
  'bg-navy-color': ['theme-dark'],
};

/** Width Type values (global.css section layout) and the one used when none is saved */
export const WIDTHS = ['full-width', 'fixed-width'];
export const DEFAULT_WIDTH = 'full-width';

/** Classes of the shared Additional options; scripts.js and block-options.css handle them */
export const OPTION = /^(anchor-[a-z0-9]+(-[a-z0-9]+)*|hide-block|animate-[a-z]+(-[a-z]+)*|(padding|margin)-(left|right|top|bottom)-[0-9]+)$/;

const text = (value) => String(value ?? '').trim().toLowerCase();

/**
 * Whether section data belongs to a Columns Container: it carries Layout values
 * (the component definition saves all four).
 * @param {Object} data The section's data attributes
 * @returns {boolean}
 */
export function hasLayout(data = {}) {
  return Object.keys(LAYOUT).some((key) => key in data);
}

/**
 * The Layout values as block classes.
 * @param {Object} data The section's data attributes
 * @returns {string[]}
 */
export function layoutClasses(data = {}) {
  return Object.entries(LAYOUT)
    .filter(([key, { values }]) => values.includes(text(data[key])))
    .map(([key, { prefix }]) => `${prefix}-${text(data[key])}`);
}

/**
 * The Additional options as block classes. They arrive as section-metadata rows
 * (data-classes-*: classesAnchor, classesHideBlock, classesPaddingleft, …) or as
 * classes of the section-metadata element (columnsOptions, kept by
 * prepareColumnsSections). Containers saved before the Additional tab used
 * containerAnimation / containerHide; those still apply. Defaults ("-default",
 * "animate-none") add nothing.
 * @param {Object} data The section's data attributes
 * @returns {string[]}
 */
export function optionClasses(data = {}) {
  const values = [];
  Object.entries(data).forEach(([key, value]) => {
    if (!/^classes[A-Z]/.test(key)) return;
    if (key === 'classesHideBlock') {
      if (text(value) === 'true') values.push('hide-block');
      return;
    }
    values.push(...text(value).split(/[\s,]+/));
  });
  values.push(...text(data.columnsOptions).split(/\s+/));
  values.push(text(data.containeranimation));
  if (text(data.containerhide) === 'true') values.push('hide-block');
  return [...new Set(values.filter((name) => OPTION.test(name)
    && name !== 'animate-none' && !name.endsWith('-default')))];
}

/**
 * The classes of the synthetic columns-container block: Layout plus Additional.
 * @param {Object} data The section's data attributes
 * @returns {string[]}
 */
export function columnsClasses(data = {}) {
  return [...layoutClasses(data), ...optionClasses(data)];
}

/**
 * The section classes of the Content tab: Width Type (Full Width when none is
 * saved; a Content Width saved by the earlier Proxy Section fields still counts)
 * and BG Color, with .theme-dark for the dark colours.
 * @param {Object} data The section's data attributes
 * @returns {string[]}
 */
export function sectionClasses(data = {}) {
  const width = [data.sectionwidth, data.contentwidth].map(text)
    .find((value) => WIDTHS.includes(value)) || DEFAULT_WIDTH;
  const color = text(data.containerbgcolor);
  return Object.hasOwn(BACKGROUNDS, color) ? [width, color, ...BACKGROUNDS[color]] : [width];
}

/**
 * The Background Image of the Content tab, in the form the Proxy Section's
 * decorateBackgroundImage() takes: without alt text it is decorative. As for
 * sections, the theme overlay tints the image only with a BG Color; Default shows
 * it as is (and a container saved with the earlier Image Overlay off stays off).
 * @param {Object} data The section's data attributes
 * @returns {{src: string, alt: string, overlay: boolean, position: string}|null}
 */
export function backgroundImageOf(data = {}) {
  const src = String(data.backgroundimage ?? '').trim();
  if (!src) return null;
  return {
    src,
    alt: String(data.backgroundimagealt ?? data.backgroundimagedescription ?? '').trim(),
    overlay: Object.hasOwn(BACKGROUNDS, text(data.containerbgcolor))
      && text(data.backgroundoverlay) !== 'false',
    position: 'center',
  };
}
