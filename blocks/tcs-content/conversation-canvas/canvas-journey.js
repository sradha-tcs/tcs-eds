/*
 * The floating journey of the Conversation Canvas search bars, as a pure function.
 *
 *   INITIAL -> FLOATING -> SECTION_DOCKED -> FLOATING_AFTER_SECTION -> ... -> FOOTER_DOCKED
 *   (HIDDEN: suppressed, e.g. the header menu is open)
 *
 * The state is worked out from the scroll position only, never from the previous state,
 * so a fast scroll or a jump (anchor link, End key) can't leave a stale state.
 * No DOM access: canvas-controller.js measures the page and applies the result.
 */

export const STATES = Object.freeze({
  INITIAL: 'initial',
  FLOATING: 'floating',
  SECTION_DOCKED: 'section-docked',
  FLOATING_AFTER_SECTION: 'floating-after-section',
  FOOTER_DOCKED: 'footer-docked',
  HIDDEN: 'hidden',
});

/** The role of a Canvas in the journey, from where it is placed. */
export const ROLES = Object.freeze({
  HEADER: 'header',
  SECTION: 'section',
  FOOTER: 'footer',
});

const {
  INITIAL, FLOATING, SECTION_DOCKED, FLOATING_AFTER_SECTION, FOOTER_DOCKED, HIDDEN,
} = STATES;

/** The states continuous scrolling may move to from each state (used by the tests). */
export const TRANSITIONS = Object.freeze({
  [INITIAL]: [FLOATING, SECTION_DOCKED, FOOTER_DOCKED, HIDDEN],
  [FLOATING]: [INITIAL, SECTION_DOCKED, FOOTER_DOCKED, HIDDEN],
  [SECTION_DOCKED]: [FLOATING, FLOATING_AFTER_SECTION, INITIAL, FOOTER_DOCKED, HIDDEN],
  [FLOATING_AFTER_SECTION]: [SECTION_DOCKED, FOOTER_DOCKED, HIDDEN],
  [FOOTER_DOCKED]: [FLOATING_AFTER_SECTION, FLOATING, SECTION_DOCKED, INITIAL, HIDDEN],
  [HIDDEN]: [INITIAL, FLOATING, SECTION_DOCKED, FLOATING_AFTER_SECTION, FOOTER_DOCKED],
});

/** Pixels of rounding allowed between a header row in place and the dock line. */
const AT_LINE = 2;

/**
 * Whether continuous scrolling may go from one state to another.
 * @param {string} from A state
 * @param {string} to A state
 * @returns {boolean}
 */
export const isAllowedTransition = (from, to) => from === to || TRANSITIONS[from].includes(to);

/**
 * Gives each Canvas its role from its placement.
 * - Primary: no role (null).
 * - The last non-Primary Canvas in the footer: footer.
 * - Any Canvas in the header, or the first one when it is in the opening section: header.
 * - Every other Canvas: section.
 * @param {Array<{ primary?: boolean, inHeader?: boolean, inFirstSection?: boolean,
 *   inFooter?: boolean }>} canvases In DOM order
 * @returns {Array<string|null>}
 */
export function assignRoles(canvases) {
  const footer = canvases.findLastIndex((c) => !c.primary && c.inFooter);
  const first = canvases.findIndex((c, i) => !c.primary && i !== footer);
  return canvases.map((c, i) => {
    if (c.primary) return null;
    if (i === footer) return ROLES.FOOTER;
    if (c.inHeader || (i === first && c.inFirstSection)) return ROLES.HEADER;
    return ROLES.SECTION;
  });
}

/**
 * Works out which search bar floats, which one is docked and the journey state.
 *
 * Canvases are in DOM order. `top` and `bottom` are document coordinates of a search
 * bar's slot (null for Primary, which has no slot). The dock line is the viewport y
 * of the top of a floating bar: `viewportHeight - offset - rowHeight`.
 *
 * @param {Object} input
 * @param {number} input.scrollY
 * @param {number} input.viewportHeight
 * @param {number} input.documentHeight
 * @param {number} [input.offset] Distance of a floating bar from the window bottom
 * @param {number|null} [input.footerTop] Document top of the footer, null when not shown
 * @param {boolean} [input.suppressed] True while something covers the page (header menu)
 * @param {number} [input.focused] Index of the Canvas whose bar holds the focus, or -1
 * @param {Array<{ primary: boolean, floats: boolean, role: string|null, top: number|null,
 *   bottom: number|null, rowHeight: number, inHeader?: boolean }>} input.canvases
 * @returns {{ state: string, owner: number, docked: number, approaching: number,
 *   lift: number }} Indexes into canvases (-1 = none), lift in px
 */
export function resolveJourney({
  scrollY, viewportHeight: vh, documentHeight, offset = 0, footerTop = null, suppressed = false,
  focused = -1, canvases,
}) {
  const result = {
    state: INITIAL, owner: -1, docked: -1, approaching: -1, lift: 0,
  };
  const atBottom = scrollY + vh >= documentHeight - 1;

  // the search bars that can be docked on, in viewport coordinates (place = document top)
  const targets = canvases
    .map((c, index) => ({ ...c, index }))
    .filter((c) => !c.primary && Number.isFinite(c.top) && Number.isFinite(c.bottom))
    .map((c) => ({
      ...c, place: c.top, top: c.top - scrollY, bottom: c.bottom - scrollY,
    }));

  const dockLine = (c) => vh - offset - c.rowHeight;
  const arrived = (c) => c.top <= dockLine(c)
    || (atBottom && c.role === ROLES.FOOTER && c.top < vh)
    || (c.index === focused && c.top < vh && c.bottom > 0);
  const onShortHero = (c) => c.inHeader && c.place < dockLine(c) - AT_LINE;
  const inPlace = (c) => {
    if (!c.inHeader) return c.bottom > 0;
    if (onShortHero(c)) return c.top >= c.place - AT_LINE;
    return c.top >= dockLine(c) - AT_LINE;
  };

  // 1. a bar in place at (or above) the dock line is docked: nothing floats
  const footer = targets.find((c) => c.role === ROLES.FOOTER);
  const docked = footer && arrived(footer)
    ? footer : targets.findLast((c) => arrived(c) && inPlace(c));
  if (docked) {
    result.docked = docked.index;
    if (suppressed) return { ...result, state: HIDDEN };
    if (docked === footer) return { ...result, state: FOOTER_DOCKED };
    const atHeader = targets.some((c) => c.role === ROLES.HEADER && arrived(c) && inPlace(c));
    return { ...result, state: atHeader ? INITIAL : SECTION_DOCKED };
  }

  // 2. otherwise Primary floats, or the last bar scrolled past that may float
  const passed = targets.filter((c) => arrived(c));
  const primary = canvases.findIndex((c) => c.primary && c.floats);
  const lastPassed = passed.findLast((c) => c.floats && c.role !== ROLES.FOOTER);
  const owner = primary >= 0 ? primary : (lastPassed?.index ?? -1);
  if (owner < 0) {
    return { ...result, state: passed.length || suppressed ? HIDDEN : INITIAL };
  }
  if (suppressed) return { ...result, state: HIDDEN };
  result.owner = owner;
  result.state = passed.some((c) => c.role === ROLES.SECTION) ? FLOATING_AFTER_SECTION : FLOATING;

  // 3. the next bar coming up hides while the floating one lands on it;
  //    without a footer Canvas the floating bar is lifted to stay above the footer
  const approaching = targets.find((c) => !arrived(c) && c.top < vh && c.bottom > 0);
  if (approaching) result.approaching = approaching.index;
  else if (!footer && footerTop !== null) result.lift = Math.max(0, vh - (footerTop - scrollY));
  return result;
}
