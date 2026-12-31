/*
 * Runs the floating journey for every Conversation Canvas on the page.
 *
 * Each Canvas registers its search bar row. On every scroll and resize this module measures
 * the page, asks canvas-journey.js what should happen, and applies it:
 * - <html data-canvas-journey-state="…">: the journey state (for CSS and analytics);
 * - .conversation-canvas-floating on the Canvas whose row floats at the bottom of the window;
 * - .conversation-canvas-approaching on the Canvas the floating row is about to dock on (its
 *   own row is hidden and inert, so only one search bar is ever in use);
 * - .conversation-canvas-yielding on a Primary (sticky) dock while another row is docked;
 * - data-canvas-at-window on a header Canvas whose row rests at the bottom of the window;
 * - data-background="light|dark" on the floating row, from the page behind it;
 * - --conversation-canvas-lift on <html>: how far a floating row is lifted above the footer.
 *
 * Not used in Universal Editor (canvas rows stay in place there).
 */
import {
  ROLES, STATES, assignRoles, resolveJourney,
} from './canvas-journey.js';
import { TONES, toneAt, toneOf } from './canvas-tone.js';

/** Gap in px between a floating row and the window bottom; keep equal to the CSS bottom. */
const FLOAT_OFFSET = 24;

/** Length of the glide when the search bar moves to its new place. */
const GLIDE_MS = 380;

const canvases = [];
let frameRequested = false;
let suppressed = false;
let focused = -1;
let allPlaced = true; // false while a registered Canvas is not in the page yet
let lastActive = { row: null, floating: false };

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** True when an element is rendered (not in a hidden tab, section or block). */
function isShown(element) {
  if (element.checkVisibility) return element.checkVisibility();
  return element.offsetParent !== null;
}

/**
 * The height of a Canvas's search bar. The open site menu under a floating bar is left out,
 * so opening the menu doesn't move the places where the bar docks.
 * @param {{ row: HTMLElement }} canvas
 * @returns {number}
 */
function barHeight({ row }) {
  const bar = row.querySelector('.conversation-canvas-bar');
  return (bar || row).offsetHeight;
}

/**
 * Where a Canvas is placed, used to give it its journey role.
 * @param {{ block: HTMLElement, primary: boolean }} canvas
 */
function placement({ block, primary }) {
  const openingSection = document.querySelector('main > .section');
  return {
    primary,
    inHeader: !!block.closest('header'),
    inFooter: !!block.closest('footer'),
    inFirstSection: !!openingSection?.contains(block),
  };
}

/**
 * Puts the Canvases in page order and gives each its role (written on the block as
 * data-canvas-role). A Canvas in a fragment (the header, the footer) registers before the
 * fragment is added to the page, so update() calls this again until every Canvas is in it.
 */
function placeCanvases() {
  const pageOrder = [...document.querySelectorAll('.conversation-canvas')];
  canvases.sort((a, b) => pageOrder.indexOf(a.block) - pageOrder.indexOf(b.block));
  const roles = assignRoles(canvases.map(placement));
  canvases.forEach((canvas, index) => {
    canvas.role = roles[index];
    canvas.block.dataset.canvasRole = roles[index];
  });
  allPlaced = canvases.every((canvas) => canvas.block.isConnected);
}

/**
 * The position of each Canvas's search bar slot in the page, as resolveJourney needs it.
 * @returns {Array}
 */
function measureCanvases() {
  return canvases.map((canvas) => {
    const measured = {
      role: canvas.role,
      floats: canvas.floats,
      top: null,
      bottom: null,
      rowHeight: barHeight(canvas),
    };
    if (!canvas.slot || !isShown(canvas.block)) return measured;
    const rect = canvas.slot.getBoundingClientRect();
    return { ...measured, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY };
  });
}

/** The page top of the footer, or null when no footer is shown (e.g. Hide Footer). */
function footerTop() {
  const footer = document.querySelector('footer');
  if (!footer || !footer.offsetHeight || !isShown(footer)) return null;
  return footer.getBoundingClientRect().top + window.scrollY;
}

/**
 * The tone (light or dark) of the page at a window height: from the sections of the page
 * and the footer, the innermost one under that point.
 * @param {number} y A window y coordinate
 * @returns {string}
 */
function pageToneAt(y) {
  const bands = [...document.querySelectorAll('main > .section, footer')].map((band) => {
    const rect = band.getBoundingClientRect();
    const style = getComputedStyle(band);
    const media = band.querySelector('picture img, video');
    const mediaRect = media?.getBoundingClientRect();
    const area = rect.width * rect.height;
    const mediaCover = mediaRect && area ? (mediaRect.width * mediaRect.height) / area : 0;
    return {
      top: rect.top,
      bottom: rect.bottom,
      tone: toneOf({ backgroundColor: style.backgroundColor, mediaCover, textColor: style.color }),
    };
  }).filter((band) => band.tone);
  const pageTone = toneOf({ backgroundColor: getComputedStyle(document.body).backgroundColor });
  return toneAt(bands, y, pageTone || TONES.LIGHT);
}

/**
 * Moves a row out of (or back into) the page flow. While it floats, its slot keeps the
 * bar's height so the page doesn't jump.
 * @param {Object} canvas
 * @param {boolean} floating
 */
function setFloating(canvas, floating) {
  const { block, slot } = canvas;
  if (block.classList.contains('conversation-canvas-floating') === floating) return;
  if (slot) slot.style.minBlockSize = floating ? `${barHeight(canvas)}px` : '';
  block.classList.toggle('conversation-canvas-floating', floating);
}

/**
 * Lets the row in use glide from where the visitor last saw a search bar to its new place
 * (a "FLIP" animation: measure, move, then animate the difference away).
 * @param {{ top: number }|null} before Where the previous row was, in the window
 * @param {HTMLElement|null} row The row now in use
 */
function glide(before, row) {
  if (!before || !row || reducedMotion.matches) return;
  const distance = before.top - row.getBoundingClientRect().top;
  if (Math.abs(distance) < 1 || Math.abs(distance) > window.innerHeight) return;
  row.animate(
    [{ transform: `translateY(${distance}px)` }, { transform: 'none' }],
    { duration: GLIDE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  );
}

/**
 * True when a header Canvas rests at the bottom of the window: nothing else floats or is
 * docked, and its slot is still below the line where a floating row would sit.
 */
function restsAtWindow(canvas, slotTop, result) {
  if (canvas.role !== ROLES.HEADER || result.state !== STATES.INITIAL) return false;
  if (result.owner >= 0 || result.docked >= 0 || slotTop === null) return false;
  const dockLine = window.innerHeight - FLOAT_OFFSET - barHeight(canvas);
  return slotTop - window.scrollY > dockLine;
}

/** Measures the page, resolves the journey and applies the result. */
function update() {
  frameRequested = false;
  if (!allPlaced) placeCanvases();
  const measured = measureCanvases();
  const result = resolveJourney({
    scrollY: window.scrollY,
    viewportHeight: window.innerHeight,
    documentHeight: document.documentElement.scrollHeight,
    offset: FLOAT_OFFSET,
    footerTop: footerTop(),
    suppressed,
    focused,
    canvases: measured,
  });

  const before = lastActive.row?.getBoundingClientRect() || null;
  let active = { row: null, floating: false };

  canvases.forEach((canvas, index) => {
    const atWindow = restsAtWindow(canvas, measured[index].top, result);
    // the Primary dock is always fixed; it gets .conversation-canvas-yielding instead
    const floating = (index === result.owner && canvas.role !== ROLES.DOCK) || atWindow;
    setFloating(canvas, floating);
    canvas.block.toggleAttribute('data-canvas-at-window', atWindow);

    const approaching = index === result.approaching;
    canvas.block.classList.toggle('conversation-canvas-approaching', approaching);
    canvas.row.inert = approaching;

    if (canvas.role === ROLES.DOCK) {
      const yielding = index !== result.owner;
      canvas.block.classList.toggle('conversation-canvas-yielding', yielding);
      canvas.row.inert = yielding;
    }
    if (floating || index === result.docked) active = { row: canvas.row, floating };
  });

  document.documentElement.dataset.canvasJourneyState = result.state;
  document.documentElement.style.setProperty('--conversation-canvas-lift', `${result.lift}px`);

  if (active.row && active.floating) {
    const rect = active.row.getBoundingClientRect();
    active.row.dataset.background = pageToneAt(rect.top + rect.height / 2);
  }
  if (active.row !== lastActive.row || active.floating !== lastActive.floating) {
    glide(before, active.row);
  }
  lastActive = active;
}

/** Runs update() once in the next animation frame, however many events come in. */
function scheduleUpdate() {
  if (frameRequested) return;
  frameRequested = true;
  window.requestAnimationFrame(update);
}

/** Page-wide listeners, added once for all Canvases. */
function listenOnce() {
  if (canvases.length > 1) return;
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  // content loading later (images, fragments) moves the slots without a scroll
  new ResizeObserver(scheduleUpdate).observe(document.body);
  // the header announces its menu; no search bar may show over an open menu
  document.addEventListener('header:menu', (event) => {
    suppressed = !!event.detail?.open;
    scheduleUpdate();
  });
}

/**
 * Keeps track of which row has the focus, so a docked row the visitor is typing in stays
 * docked.
 * @param {HTMLElement} row
 */
function trackFocus(row) {
  row.addEventListener('focusin', () => {
    focused = canvases.findIndex((canvas) => canvas.row === row);
    scheduleUpdate();
  });
  row.addEventListener('focusout', (event) => {
    if (row.contains(event.relatedTarget)) return;
    focused = -1;
    scheduleUpdate();
  });
}

/**
 * Adds a Canvas to the journey.
 * @param {Object} canvas
 * @param {HTMLElement} canvas.block The block
 * @param {HTMLElement} canvas.row The search bar row (the part that floats)
 * @param {HTMLElement|null} canvas.slot The row's place in the page (null for Primary)
 * @param {boolean} canvas.primary True for Primary (sticky)
 * @param {boolean} canvas.floats False for "Stays in place"
 */
export default function registerCanvas(canvas) {
  canvases.push({ ...canvas, role: ROLES.SECTION });
  // the header, main and footer Canvases register at different times
  placeCanvases();
  trackFocus(canvas.row);
  listenOnce();
  scheduleUpdate();
}
