/*
 * The floating journey of the Conversation Canvas search bars, as pure functions.
 *
 *   initial → floating → section-docked → floating-after-section → … → footer-docked
 *   (hidden: nothing may show, e.g. while the header menu is open)
 *
 * The search bar has its full width at the page header and on the footer, and is a little
 * narrower everywhere else (isCompact). Its height never changes.
 *
 * The state is worked out from the scroll position alone, never from the previous state,
 * so a fast scroll or a jump (anchor link, End key) can't leave a wrong state behind.
 * No DOM access here: canvas-controller.js measures the page and applies the result.
 */

export const STATES = Object.freeze({
  INITIAL: 'initial',
  FLOATING: 'floating',
  SECTION_DOCKED: 'section-docked',
  FLOATING_AFTER_SECTION: 'floating-after-section',
  FOOTER_DOCKED: 'footer-docked',
  HIDDEN: 'hidden',
});

/** The role of a Canvas in the journey, from where it is placed on the page. */
export const ROLES = Object.freeze({
  HEADER: 'header',
  SECTION: 'section',
  FOOTER: 'footer',
  DOCK: 'dock',
});

/** Pixels of rounding allowed when a header search bar is compared with its rest position. */
export const AT_LINE = 2;

/**
 * Gives every Canvas its role from its placement, never from author settings:
 * - Primary (sticky): dock.
 * - The last non-Primary Canvas inside the footer: footer (the final stop).
 * - A Canvas inside the header, or the first Canvas when it is in the opening section: header.
 * - Every other Canvas: section.
 * @param {Array<{ primary?: boolean, inHeader?: boolean, inFirstSection?: boolean,
 *   inFooter?: boolean }>} canvases In page order
 * @returns {string[]} One role per Canvas
 */
export function assignRoles(canvases) {
  const footerIndex = canvases.findLastIndex((canvas) => !canvas.primary && canvas.inFooter);
  const firstIndex = canvases.findIndex(
    (canvas, index) => !canvas.primary && index !== footerIndex,
  );
  return canvases.map((canvas, index) => {
    if (canvas.primary) return ROLES.DOCK;
    if (index === footerIndex) return ROLES.FOOTER;
    if (canvas.inHeader || (index === firstIndex && canvas.inFirstSection)) return ROLES.HEADER;
    return ROLES.SECTION;
  });
}

/**
 * The search bars a floating bar can dock on, with their positions in the window.
 * @param {Array} canvases See resolveJourney
 * @param {number} scrollY
 * @returns {Array} The Canvases with a measured slot, plus index, place, top and bottom
 */
function dockTargets(canvases, scrollY) {
  return canvases
    .map((canvas, index) => ({ ...canvas, index }))
    .filter((canvas) => canvas.role !== ROLES.DOCK
      && Number.isFinite(canvas.top) && Number.isFinite(canvas.bottom))
    .map((canvas) => ({
      ...canvas,
      place: canvas.top, // position in the page
      top: canvas.top - scrollY, // position in the window
      bottom: canvas.bottom - scrollY,
    }));
}

/**
 * Works out the journey state, which search bar floats, which one is docked, which one is
 * coming up (hidden while the floating bar lands on it) and how far a floating bar must be
 * lifted to stay above the footer.
 *
 * `top` and `bottom` are page coordinates of a Canvas's search bar slot (null when it isn't
 * shown). The dock line is where the top of a floating bar sits in the window:
 * `viewportHeight - offset - rowHeight`.
 *
 * @param {Object} input
 * @param {number} input.scrollY
 * @param {number} input.viewportHeight
 * @param {number} input.documentHeight
 * @param {number} [input.offset] Gap between a floating bar and the window bottom (px)
 * @param {number|null} [input.footerTop] Page top of the footer; null when no footer shows
 * @param {boolean} [input.suppressed] True while something covers the page (header menu)
 * @param {Array<{ role: string, floats: boolean, top: number|null, bottom: number|null,
 *   rowHeight: number }>} input.canvases In page order
 * @returns {{ state: string, owner: number, docked: number, approaching: number,
 *   lift: number }} Indexes into canvases (-1 = none); lift in px
 */
export function resolveJourney({
  scrollY, viewportHeight, documentHeight, offset = 0, footerTop = null,
  suppressed = false, canvases,
}) {
  const result = {
    state: STATES.INITIAL, owner: -1, docked: -1, approaching: -1, lift: 0,
  };
  const targets = dockTargets(canvases, scrollY);
  const atPageBottom = scrollY + viewportHeight >= documentHeight - 1;
  const dockLine = (canvas) => viewportHeight - offset - canvas.rowHeight;

  // "arrived": the slot has come up to the dock line (or the page can't scroll further
  // and the footer Canvas is on screen). The focus doesn't count: a bar the visitor is
  // typing in floats along with the page like any other.
  const onScreen = (canvas) => canvas.top < viewportHeight && canvas.bottom > 0;
  const arrived = (canvas) => canvas.top <= dockLine(canvas)
    || (atPageBottom && canvas.role === ROLES.FOOTER && canvas.top < viewportHeight);

  // "in place": the slot is still where a docked bar is shown. A bar that may float leaves
  // its place (and floats on) as soon as the page scrolls it AT_LINE px past the dock line,
  // or past its starting position when it starts above the dock line (a short hero).
  // A "Stays in place" bar keeps its place until its slot leaves the top of the window.
  const inPlace = (canvas) => {
    if (!canvas.floats) return canvas.bottom > 0;
    const startsAboveLine = canvas.place < dockLine(canvas) - AT_LINE;
    const restLine = startsAboveLine ? canvas.place : dockLine(canvas);
    return canvas.top >= restLine - AT_LINE;
  };

  // 1. A slot that has arrived and is still in place shows its own bar: nothing floats.
  //    The footer Canvas wins as soon as it arrives: it is the final stop.
  const footer = targets.find((canvas) => canvas.role === ROLES.FOOTER);
  const docked = footer && arrived(footer)
    ? footer
    : targets.findLast((canvas) => arrived(canvas) && inPlace(canvas));
  if (docked) {
    result.docked = docked.index;
    if (suppressed) return { ...result, state: STATES.HIDDEN };
    if (docked === footer) return { ...result, state: STATES.FOOTER_DOCKED };
    const atHeader = docked.role === ROLES.HEADER;
    return { ...result, state: atHeader ? STATES.INITIAL : STATES.SECTION_DOCKED };
  }

  // 2. Otherwise one bar floats: Primary (from the top of the page), or the bar of the last
  //    Canvas scrolled past that may float. Nothing floats when only "Stays in place"
  //    Canvases were passed.
  const passed = targets.filter(arrived);
  const dockIndex = canvases.findIndex((canvas) => canvas.role === ROLES.DOCK && canvas.floats);
  const lastFloating = passed.findLast((canvas) => canvas.floats);
  const owner = dockIndex >= 0 ? dockIndex : (lastFloating?.index ?? -1);
  if (owner < 0) {
    return { ...result, state: passed.length || suppressed ? STATES.HIDDEN : STATES.INITIAL };
  }
  if (suppressed) return { ...result, state: STATES.HIDDEN };
  result.owner = owner;
  const afterSection = passed.some((canvas) => canvas.role === ROLES.SECTION);
  result.state = afterSection ? STATES.FLOATING_AFTER_SECTION : STATES.FLOATING;

  // 3. The next slot coming up hides its bar while the floating one lands on it.
  //    Without a footer Canvas the floating bar is lifted so it never covers the footer.
  const approaching = targets.find((canvas) => !arrived(canvas) && onScreen(canvas));
  if (approaching) {
    result.approaching = approaching.index;
  } else if (!footer && footerTop !== null) {
    result.lift = Math.max(0, viewportHeight - (footerTop - scrollY));
  }
  return result;
}

/**
 * True when a Canvas's search bar is a little narrower ("compact"). The bar keeps its full
 * width at the page header (docked, or resting at the window bottom) and on the footer Canvas;
 * it is compact while it floats and on section Canvases. The Primary dock keeps its width.
 * The CSS gives a compact bar its full width again while the visitor uses it (focus, menu).
 * @param {Object} canvas
 * @param {string} canvas.role A ROLES value
 * @param {boolean} canvas.floating True while its row floats at the bottom of the window
 * @param {boolean} canvas.atWindow True while a header bar rests at the window bottom
 * @returns {boolean}
 */
export function isCompact({ role, floating, atWindow }) {
  if (role === ROLES.DOCK) return false;
  if (role === ROLES.SECTION) return true;
  return floating && !atWindow;
}
