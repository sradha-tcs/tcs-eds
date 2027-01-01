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
 * - .conversation-canvas-compact on a Canvas whose search bar is a little narrower;
 * - data-background="light|dark" on the floating row, from the page behind it;
 * - --conversation-canvas-lift on <html>: how far a floating row is lifted above the footer.
 *
 * It also makes all the search bars feel like one: a question typed in one field shows in
 * every field, and when another bar takes over, the focus moves with the visitor.
 *
 * Not used in Universal Editor (canvas rows stay in place there).
 */
import {
  ROLES, STATES, assignRoles, isCompact, resolveJourney,
} from './canvas-journey.js';
import { TONES, toneAt, toneOf } from './canvas-tone.js';

/** Gap in px between a floating row and the window bottom; keep equal to the CSS bottom. */
const FLOAT_OFFSET = 24;

/** Length of the glide when the search bar moves to its new place. */
const GLIDE_MS = 380;

const canvases = [];
let frameRequested = false;
let suppressed = false;
let allPlaced = true; // false while a registered Canvas is not in the page yet
let listening = false; // true once the page-wide listeners are added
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
 * data-canvas-role).
 * - A Canvas in a fragment (the header, the footer) registers before the fragment is added
 *   to the page: it waits, without a role, and update() calls this again until it is in.
 * - A Canvas that was in the page and has been taken out (e.g. a block rendered again) is
 *   dropped, so it can't take the place of a Canvas that is still there.
 */
function placeCanvases() {
  const inPage = canvases.filter((canvas) => canvas.block.isConnected);
  const waiting = canvases.filter((canvas) => !canvas.block.isConnected && !canvas.wasPlaced);

  const pageOrder = [...document.querySelectorAll('.conversation-canvas')];
  inPage.sort((a, b) => pageOrder.indexOf(a.block) - pageOrder.indexOf(b.block));
  const roles = assignRoles(inPage.map(placement));
  inPage.forEach((canvas, index) => {
    canvas.role = roles[index];
    canvas.block.dataset.canvasRole = roles[index];
    canvas.wasPlaced = true;
  });
  waiting.forEach((canvas) => { canvas.role = null; });

  canvases.splice(0, canvases.length, ...inPage, ...waiting);
  allPlaced = waiting.length === 0;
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
    if (!canvas.role || !canvas.slot || !isShown(canvas.block)) return measured;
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
 * Where a row's search bar is in the window, as the visitor sees it (with its width).
 * @param {HTMLElement|null} row
 * @returns {DOMRect|null}
 */
function barRect(row) {
  const bar = row?.querySelector('.conversation-canvas-bar') || row;
  return bar ? bar.getBoundingClientRect() : null;
}

/**
 * Lets the row in use glide from where the visitor last saw a search bar to its new place,
 * and its bar widen or narrow from the width it had (a "FLIP" animation: measure, move,
 * then animate the difference away). The height never changes.
 * @param {DOMRect|null} before Where the previous search bar was, in the window
 * @param {HTMLElement|null} row The row now in use
 */
function glide(before, row) {
  const after = barRect(row);
  if (!before || !after?.width || reducedMotion.matches) return;
  const timing = { duration: GLIDE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

  const distance = (before.top + before.height / 2) - (after.top + after.height / 2);
  if (Math.abs(distance) > window.innerHeight) return; // too far to follow: it just appears
  if (Math.abs(distance) >= 1) {
    row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], timing);
  }

  const bar = row.querySelector('.conversation-canvas-bar');
  if (bar && Math.abs(before.width - after.width) >= 1) {
    bar.animate({ maxInlineSize: [`${before.width}px`, `${after.width}px`] }, timing);
  }
}

/** The question field of a search bar row. */
function fieldOf(row) {
  return row.querySelector('.conversation-canvas-input');
}

/**
 * When another bar takes over while the visitor is typing, the focus moves to the new bar
 * (same question, cursor at the end), so the visitor can go on typing without a click.
 * @param {HTMLElement|null} previous The row that was in use
 * @param {HTMLElement|null} next The row now in use
 */
function handOverFocus(previous, next) {
  if (!previous || !next || previous === next || next.inert) return;
  if (!previous.contains(document.activeElement)) return;
  const field = fieldOf(next);
  if (!field) return;
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
}

/**
 * Shows the question typed in one field in every other field, so each search bar the visitor
 * meets on the way already holds it.
 * @param {HTMLInputElement} source The field the visitor typed in
 */
function shareQuestion(source) {
  canvases.forEach(({ row }) => {
    const field = fieldOf(row);
    if (field && field !== source) field.value = source.value;
  });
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
    canvases: measured,
  });

  const before = barRect(lastActive.row);
  let active = { row: null, floating: false };

  canvases.forEach((canvas, index) => {
    const atWindow = restsAtWindow(canvas, measured[index].top, result);
    // the Primary dock is always fixed; it gets .conversation-canvas-yielding instead
    const floating = (index === result.owner && canvas.role !== ROLES.DOCK) || atWindow;
    setFloating(canvas, floating);
    canvas.block.toggleAttribute('data-canvas-at-window', atWindow);
    const compact = !!canvas.role && isCompact({ role: canvas.role, floating, atWindow });
    canvas.block.classList.toggle('conversation-canvas-compact', compact);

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
    handOverFocus(lastActive.row, active.row);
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
  if (listening) return;
  listening = true;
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
 * Shares the question of a row's field with the other search bars, as the visitor types.
 * The voice button and a Suggestion put in the field send the same "input" event.
 * @param {HTMLElement} row
 */
function shareQuestionFrom(row) {
  const field = fieldOf(row);
  field?.addEventListener('input', () => shareQuestion(field));
}

/**
 * Gives a Canvas added later the question already typed in another search bar.
 * @param {HTMLElement} row The new Canvas's row
 */
function takeTypedQuestion(row) {
  const field = fieldOf(row);
  const typed = canvases.map((canvas) => fieldOf(canvas.row)?.value).find(Boolean);
  if (field && typed) field.value = typed;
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
  takeTypedQuestion(canvas.row);
  canvases.push({ ...canvas, role: null, wasPlaced: false });
  // the header, main and footer Canvases register at different times
  placeCanvases();
  shareQuestionFrom(canvas.row);
  listenOnce();
  scheduleUpdate();
}
