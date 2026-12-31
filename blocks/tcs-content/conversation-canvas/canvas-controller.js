/*
 * One controller per page for every Conversation Canvas: it measures where the search bars
 * are, asks canvas-journey.js which one floats or is docked, and applies the answer.
 *
 * Performance: the page is measured on registration, on window resize and when the body
 * size settles (images, sections and the footer load later); never while scrolling.
 * A scroll only schedules one animation frame, which writes only what changed.
 */
import { isEditor } from '../../../scripts/scripts.js';
import { prefersReducedMotion } from '../../../scripts/utils.js';
import { assignRoles, resolveJourney, STATES } from './canvas-journey.js';
import { LIGHT, toneAt, toneOf } from './canvas-tone.js';

const FLOATING = 'conversation-canvas-floating';
const OWNER = 'conversation-canvas-owner';
const APPROACHING = 'conversation-canvas-approaching';
const HANDOFF = 'conversation-canvas-handoff';
const GLIDE = 'conversation-canvas-glide';
const GLIDE_OPTIONS = { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
const RESIZE_SETTLE_MS = 100;
/** The page bands whose background decides the tone behind a floating bar. */
const BANDS = 'main > .section, main .section .block, footer, footer .block';
/** A picture covering at least this share of a band makes it a picture band. */
const COVERS = 0.5;

const entries = [];
const registered = new WeakSet();
const glides = new WeakMap();
const tones = new WeakMap();
let geometry = null;
let previous = {};
let shown = null;
let frame = 0;
let dirty = true;
let listening = false;
let suppressed = false;
let focusedEntry = null;
let settleTimer = 0;
let lastState = '';

/* ------------------------------------------------------------------ measuring */

const byDomOrder = (a, b) => (
  a.block.compareDocumentPosition(b.block) === Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/** A hidden Canvas (Hide block, or in a hidden section or tab) takes no part. */
const isActive = (entry) => !entry.block.classList.contains('hideblock')
  && (entry.primary ? entry.block : entry.slot).getClientRects().length > 0;

/** The first section of the page that shows something (hidden blocks don't count). */
function openingSection() {
  const editing = isEditor();
  return [...document.querySelectorAll('main > .section')].find((section) => !section.hidden
    && [...section.querySelectorAll(':scope > div > *')].some((child) => {
      if (child.matches('.section-metadata')) return false;
      if (child.classList.contains('block')) return editing || !child.classList.contains('hideblock');
      return !!(child.textContent.trim() || child.querySelector('img, picture, video, iframe'));
    })) || null;
}

function coveredByMedia(element, box, style) {
  if (/url\(/.test(style.backgroundImage)) return true;
  const area = box.width * box.height;
  return [...element.querySelectorAll('img, video')].some((media) => {
    const rect = media.getBoundingClientRect();
    return rect.width * rect.height >= area * COVERS;
  });
}

/** The tone of each page band, in document coordinates. */
function measureBands(scrollY) {
  const bands = [];
  document.querySelectorAll(BANDS).forEach((element) => {
    if (element.classList.contains('hideblock') || element.closest('.conversation-canvas-search')) return;
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const style = getComputedStyle(element);
    const media = coveredByMedia(element, box, style);
    const text = media ? element.querySelector('h1, h2, h3, h4, h5, h6, p') : null;
    const tone = toneOf({
      backgroundColor: style.backgroundColor,
      media,
      textColor: text ? getComputedStyle(text).color : '',
    });
    if (tone) {
      const { left, right } = box;
      bands.push({
        top: box.top + scrollY, bottom: box.bottom + scrollY, left, right, tone,
      });
    }
  });
  return bands;
}

/** Lets go of a bar: back in its place, usable, no floating classes. */
function release(entry) {
  glides.get(entry.row)?.cancel();
  entry.row.classList.remove(FLOATING, HANDOFF, GLIDE);
  entry.block.classList.remove(OWNER);
  entry.row.inert = !!entry.primary;
  if (entry.slot) {
    entry.slot.style.minHeight = '';
    entry.slot.classList.remove(APPROACHING);
  }
}

function measure() {
  // Canvases removed from the page (Universal Editor re-decoration) are dropped.
  // A Canvas decorated before it joined the page (in a fragment) is kept until then.
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry.block.isConnected) entry.seen = true;
    else if (entry.seen) {
      release(entry);
      entries.splice(i, 1);
    }
  }
  const live = entries.filter((e) => e.block.isConnected && isActive(e)).sort(byDomOrder);
  entries.filter((e) => e.block.isConnected && !live.includes(e)).forEach((e) => {
    release(e);
    delete e.block.dataset.canvasRole;
  });

  const opener = openingSection();
  const roles = assignRoles(live.map((e) => ({
    primary: e.primary,
    inHeader: !!e.block.closest('header'),
    inFirstSection: !!opener?.contains(e.block),
    inFooter: !!e.block.closest('footer'),
  })));
  const { scrollY } = window;
  const canvases = live.map((e, i) => {
    if (e.primary) {
      return {
        primary: true, floats: e.floats, role: null, top: null, bottom: null, rowHeight: 0,
      };
    }
    const rect = e.slot.getBoundingClientRect();
    return {
      primary: false,
      floats: e.floats,
      role: roles[i],
      inHeader: !!e.block.closest('header'),
      top: rect.top + scrollY,
      bottom: rect.bottom + scrollY,
      rowHeight: e.row.offsetHeight,
    };
  });
  // the distance of a floating bar from the window bottom comes from the CSS
  const slot = live.find((e) => e.slot)?.slot;
  const offset = slot ? parseFloat(getComputedStyle(slot).scrollMarginBottom) || 0 : 0;
  const footer = document.querySelector('footer');
  const footerShown = !!footer?.getClientRects().length;
  geometry = {
    live,
    canvases,
    offset,
    footerTop: footerShown ? footer.getBoundingClientRect().top + scrollY : null,
    documentHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    viewportWidth: document.documentElement.clientWidth,
    bands: measureBands(scrollY),
    base: toneOf({ backgroundColor: getComputedStyle(document.body).backgroundColor }) || LIGHT,
  };
  dirty = false;
}

/* ------------------------------------------------------------------ applying */

/** The box of a bar when it is entirely in the window, else null. */
function inWindow(row) {
  const box = row.getBoundingClientRect();
  return box.width > 0 && box.top >= 0 && box.bottom <= window.innerHeight ? box : null;
}

/** Glides a bar from where the visitor last saw a bar to its new place (FLIP). */
function handOver(row, from, sameRow = false) {
  glides.get(row)?.cancel();
  if (typeof row.animate !== 'function') return;
  if (row.classList.contains(FLOATING)) row.classList.add(GLIDE);
  const to = row.getBoundingClientRect();
  const still = prefersReducedMotion() || isEditor();
  const size = (width) => (sameRow || Math.abs(from.width - to.width) < 1 ? {} : { width: `${width}px` });
  const keyframes = still
    ? [{ opacity: 1 }, { opacity: 1 }]
    : [
      { transform: `translateY(${Math.round(from.top - to.top)}px)`, ...size(from.width) },
      { transform: 'translateY(0)', ...size(to.width) },
    ];
  const animation = row.animate(keyframes, still ? { duration: 0 } : GLIDE_OPTIONS);
  glides.set(row, animation);
  const done = () => {
    if (glides.get(row) !== animation) return;
    glides.delete(row);
    if (!row.classList.contains(FLOATING)) row.classList.remove(GLIDE);
  };
  animation.addEventListener('finish', done);
  animation.addEventListener('cancel', done);
}

function setState(state) {
  if (state === lastState) return;
  lastState = state;
  document.documentElement.dataset.canvasJourneyState = state;
}

function apply(result) {
  const { live, canvases, offset } = geometry;
  const was = shown && !shown.entry.primary && shown.entry.block.isConnected ? shown : null;
  const from = was ? inWindow(was.entry.row) : null;
  const rising = result.owner >= 0 ? live[result.owner] : null;
  const risingBox = rising && !rising.primary && !rising.row.classList.contains(FLOATING)
    ? inWindow(rising.row) : null;
  const floating = result.owner >= 0;
  const editing = isEditor();

  live.forEach((entry, i) => {
    const owns = i === result.owner;
    const { block, row, slot } = entry;
    block.dataset.canvasRole = canvases[i].role || 'dock';
    block.classList.toggle(OWNER, owns);
    if (entry.primary) {
      row.inert = !owns;
    } else {
      // while one bar floats, the others are placeholders (authors can still select them)
      row.inert = floating && !owns && !editing;
      // the slot keeps the bar's height: nothing below it moves (no layout shift)
      slot.style.minHeight = owns ? `${canvases[i].rowHeight}px` : '';
      slot.classList.toggle(APPROACHING, i === result.approaching && floating);
    }
    // a bar that starts floating while the next one comes up skips its entry animation
    if (!owns) row.classList.remove(HANDOFF, GLIDE);
    else if (!row.classList.contains(FLOATING)) {
      row.classList.toggle(HANDOFF, result.approaching >= 0);
    }
    row.classList.toggle(FLOATING, owns);
    row.style.setProperty('--conversation-canvas-lift', owns ? `${result.lift}px` : '0px');
  });

  const index = floating ? result.owner : result.docked;
  const now = index >= 0 ? { entry: live[index], floating } : null;
  if (from && now && !now.entry.primary
    && (now.entry !== was.entry || now.floating !== was.floating)) {
    handOver(now.entry.row, from, now.entry === was.entry);
  } else if (!from && risingBox) handOver(rising.row, risingBox, true);
  shown = now;

  // links focused with the keyboard scroll clear of the floating bar (WCAG 2.4.11)
  const owner = canvases[result.owner];
  const obscured = owner && !owner.primary ? owner.rowHeight + offset : 0;
  document.documentElement.style.scrollPaddingBottom = obscured ? `${obscured}px` : '';
  setState(result.state);
}

/** Light or dark glass for the floating bar, from the band behind its middle. */
function applyTones(result) {
  const {
    live, canvases, bands, base, offset, viewportHeight, viewportWidth,
  } = geometry;
  live.forEach((entry, i) => {
    if (entry.primary) return;
    const middle = i === result.owner
      ? window.scrollY + viewportHeight - offset - result.lift - canvases[i].rowHeight / 2
      : null;
    const tone = middle === null ? '' : toneAt(bands, viewportWidth / 2, middle, base);
    if (tones.get(entry.row) === tone) return;
    tones.set(entry.row, tone);
    if (tone) entry.row.dataset.background = tone;
    else delete entry.row.dataset.background;
  });
}

function update() {
  frame = 0;
  try {
    if (dirty) measure();
    if (!geometry?.live.length) return;
    const focused = focusedEntry ? geometry.live.indexOf(focusedEntry) : -1;
    const result = resolveJourney({
      ...geometry, scrollY: window.scrollY, suppressed, focused,
    });
    if (Object.keys(result).some((key) => result[key] !== previous[key])) apply(result);
    applyTones(result);
    previous = result;
  } catch {
    // a failure never breaks the page: nothing floats, every bar stays in its place
    entries.forEach(release);
    setState(STATES.HIDDEN);
  }
}

/* ------------------------------------------------------------------ listening */

function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}

function remeasure() {
  dirty = true;
  previous = {};
  schedule();
}

function remeasureSettled() {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(remeasure, RESIZE_SETTLE_MS);
}

function listen() {
  listening = true;
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', remeasure);
  // a header that covers the page announces its menu (detail.open): nothing floats meanwhile
  document.addEventListener('header:menu', (event) => {
    suppressed = !!event.detail?.open;
    schedule();
  });
  // a bar in use (focus in it) stays docked while it is on screen
  document.addEventListener('focusin', (event) => {
    const held = entries.find((e) => !e.primary && e.row.contains(event.target));
    const next = held && !held.row.classList.contains(FLOATING) ? held : null;
    if (next === focusedEntry) return;
    focusedEntry = next;
    cancelAnimationFrame(frame);
    update();
  });
  document.addEventListener('focusout', (event) => {
    if (focusedEntry && !focusedEntry.row.contains(event.relatedTarget)) {
      focusedEntry = null;
      schedule();
    }
  });
  new ResizeObserver(remeasureSettled).observe(document.body);
}

/**
 * Adds a Canvas to the page's floating journey.
 * @param {Object} entry
 * @param {Element} entry.block The .conversation-canvas block
 * @param {Element} entry.row The element that floats (search bar, or the Primary dock)
 * @param {Element|null} entry.slot The search bar's place in the block (null for Primary)
 * @param {boolean} entry.primary
 * @param {boolean} entry.floats False for "Stays in place"
 */
export default function registerCanvas(entry) {
  if (registered.has(entry.block)) return;
  registered.add(entry.block);
  entries.push({ ...entry, seen: entry.block.isConnected });
  if (!listening) listen();
  remeasure();
}
