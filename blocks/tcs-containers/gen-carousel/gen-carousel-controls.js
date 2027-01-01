/** Previous / next icons (the icon names in /icons) */
export const ARROW_STYLES = {
  'arrow-inline': { prev: 'chevron-left', next: 'chevron-right', type: 'icon' },
  'arrow-block': { prev: 'arrow-left', next: 'arrow-right', type: 'icon' },
};

/** Arrow navigation style values (_gen-carousel.json), the first one is the default */
export const NAVIGATION_STYLES = ['default', 'arrows', 'arrows-counter', 'arrows-counter-inline'];

/** The styles with a slide counter (straight arrows, no dots) */
const COUNTER_STYLES = ['arrows-counter', 'arrows-counter-inline'];

/**
 * The icon set of the previous / next buttons: an authored arrow-* class, else straight
 * arrows for the counter styles (design) and chevrons for the other styles.
 * @param {DOMTokenList} classList The block's classes
 * @returns {string} An ARROW_STYLES key
 */
export function readArrowStyle(classList) {
  const authored = Object.keys(ARROW_STYLES).find((key) => classList.contains(key));
  if (authored) return authored;
  return COUNTER_STYLES.some((style) => classList.contains(style)) ? 'arrow-block' : 'arrow-inline';
}

/**
 * The authored Arrow navigation style.
 * @param {DOMTokenList} classList The block's classes
 * @returns {'default'|'arrows'|'arrows-counter'|'arrows-counter-inline'}
 */
export function readNavigationStyle(classList) {
  return NAVIGATION_STYLES.find((name) => classList.contains(name)) || NAVIGATION_STYLES[0];
}

/**
 * Which controls the carousel shows.
 *   Default (No Navigation): dots only.
 *   Arrows: previous / next arrows inline with the dots.
 *   01 / 05 Counter with Arrows: a slide counter and arrows instead of the dots, on the
 *   slide (counter left, arrows right).
 *   ← 01 / 05 → Counter between Arrows: the counter between two plain arrows, centred
 *   below the slides, instead of the dots.
 * Arrows need Manual Scroll: with Auto Scroll only the dots and the pause button show.
 * @param {{nav: {manual: boolean, auto: boolean}, navigationStyle: string}} options
 * @returns {{arrows: 'none'|'inline'|'counter'|'counter-inline', dots: boolean,
 *   loop: boolean, hideEnds: boolean}}
 */
export function controlsLayout({ nav, navigationStyle } = {}) {
  let arrows = 'none';
  if (nav?.manual && navigationStyle === 'arrows') arrows = 'inline';
  if (nav?.manual && navigationStyle === 'arrows-counter') arrows = 'counter';
  if (nav?.manual && navigationStyle === 'arrows-counter-inline') arrows = 'counter-inline';
  return {
    arrows,
    dots: !['counter', 'counter-inline'].includes(arrows),
    loop: false,
    hideEnds: true,
  };
}

/** Extra layout settings (none yet); kept so variants can add them without touching decorate */
export function controlsExtras() {
  return {};
}
