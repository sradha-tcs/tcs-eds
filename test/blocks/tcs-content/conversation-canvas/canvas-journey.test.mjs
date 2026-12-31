/*
 * Unit tests of the Conversation Canvas floating journey
 * (blocks/tcs-content/conversation-canvas/canvas-journey.js). Run: node --test test/
 * The 42 cases of the specification (attachment 04, section 6.1).
 *
 * Page used by most cases: window 1000px high, search rows 72px high, floating 24px
 * above the window bottom, so the dock line is at 904. Rows at 500 (hero), 3000
 * (section) and 6000 (footer); the page is 6400px high and its footer starts at 5800.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLES, STATES, TRANSITIONS, assignRoles, isAllowedTransition, resolveJourney,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-journey.js';

const VH = 1000;
const ROW = 72;
const MAX = 5400;
const arrival = (top) => top - 904;

const slot = (top, extra = {}) => ({
  primary: false, floats: true, top, bottom: top + ROW, rowHeight: ROW, ...extra,
});
const PRIMARY = {
  primary: true, floats: true, top: null, bottom: null, rowHeight: 0,
};

/** A page resolver: `page(canvases, places)(scrollY, more)`. */
const page = (canvases, places, extra = {}) => {
  const roles = assignRoles(canvases.map((c, i) => ({
    primary: c.primary,
    inHeader: places[i] === 'header',
    inFirstSection: places[i] === 'hero',
    inFooter: places[i] === 'footer',
  })));
  const list = canvases.map((c, i) => ({ ...c, role: roles[i] }));
  return (scrollY, more = {}) => resolveJourney({
    scrollY,
    viewportHeight: VH,
    documentHeight: 6400,
    offset: 24,
    footerTop: 5800,
    canvases: list,
    ...extra,
    ...more,
  });
};

/** Scrolls from 0 to MAX and back; returns the states seen and any transition not allowed. */
const walk = (resolve, step = 5) => {
  const ys = [];
  for (let y = 0; y <= MAX; y += step) ys.push(y);
  for (let y = MAX; y >= 0; y -= step) ys.push(y);
  const states = ys.map((y) => resolve(y).state);
  const bad = states
    .map((to, i) => [states[i - 1], to])
    .filter(([from, to], i) => i > 0 && !isAllowedTransition(from, to));
  return { states, bad };
};

/** The states in order, without repeats. */
const sequence = (states) => states.filter((s, i) => s !== states[i - 1]);

const oneFloatsAtMost = (resolve, step = 25) => {
  for (let y = 0; y <= MAX; y += step) {
    const { owner, docked } = resolve(y);
    assert.ok(owner === -1 || docked === -1, `y ${y}: owner ${owner}, docked ${docked}`);
  }
};

const home = page([slot(500), slot(3000), slot(6000)], ['hero', 'section', 'footer']);

describe('roles from placement', () => {
  it('header, section and footer', () => {
    assert.deepEqual(
      assignRoles([{ inHeader: true }, {}, { inFooter: true }]),
      [ROLES.HEADER, ROLES.SECTION, ROLES.FOOTER],
    );
  });

  it('the hero (first Canvas, in the first section) starts the journey without a header Canvas', () => {
    assert.deepEqual(
      assignRoles([{ inFirstSection: true }, {}, { inFooter: true }]),
      [ROLES.HEADER, ROLES.SECTION, ROLES.FOOTER],
    );
  });

  it('a first Canvas further down the page is a section, not the start', () => {
    assert.deepEqual(assignRoles([{}, { inFooter: true }]), [ROLES.SECTION, ROLES.FOOTER]);
  });

  it('only the last Canvas in the footer is the footer stop; Primary has no role', () => {
    assert.deepEqual(
      assignRoles([{ primary: true }, { inFooter: true }, { inFooter: true }]),
      [null, ROLES.SECTION, ROLES.FOOTER],
    );
  });
});

describe('the journey down the page', () => {
  it('INITIAL: the hero Canvas in place', () => {
    const r = home(0);
    assert.equal(r.state, STATES.INITIAL);
    assert.equal(r.docked, 0);
    assert.equal(r.owner, -1);
  });

  it('FLOATING once the hero row has scrolled off the top', () => {
    const r = home(600);
    assert.equal(r.state, STATES.FLOATING);
    assert.equal(r.owner, 0);
  });

  it('still FLOATING while the section Canvas comes up (the landing target)', () => {
    const r = home(arrival(3000) - 50);
    assert.equal(r.state, STATES.FLOATING);
    assert.equal(r.approaching, 1);
  });

  it('SECTION_DOCKED when the section row reaches the floating position', () => {
    const r = home(2096);
    assert.equal(r.state, STATES.SECTION_DOCKED);
    assert.equal(r.docked, 1);
    assert.equal(r.owner, -1);
  });

  it('FLOATING_AFTER_SECTION: the section Canvas floats on (its variation)', () => {
    const r = home(3100);
    assert.equal(r.state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(r.owner, 1);
  });

  it('FOOTER_DOCKED at the footer Canvas, down to the very bottom', () => {
    assert.equal(home(arrival(6000) - 1).approaching, 2);
    assert.equal(home(5096).state, STATES.FOOTER_DOCKED);
    const bottom = home(MAX);
    assert.equal(bottom.state, STATES.FOOTER_DOCKED);
    assert.equal(bottom.owner, -1);
  });

  it('at most one Canvas floats, never while one is docked', () => {
    oneFloatsAtMost(home);
  });
});

describe('transitions', () => {
  it('continuous scrolling down and up only makes allowed transitions', () => {
    const { states, bad } = walk(home);
    assert.deepEqual(bad, []);
    assert.deepEqual([...new Set(states)].sort(), [
      STATES.FLOATING, STATES.FLOATING_AFTER_SECTION, STATES.FOOTER_DOCKED,
      STATES.INITIAL, STATES.SECTION_DOCKED,
    ]);
  });

  it('scrolling up: FOOTER_DOCKED -> FLOATING_AFTER_SECTION -> SECTION_DOCKED -> FLOATING -> INITIAL', () => {
    const states = [];
    for (let y = MAX; y >= 0; y -= 5) states.push(home(y).state);
    assert.deepEqual(sequence(states), [
      STATES.FOOTER_DOCKED, STATES.FLOATING_AFTER_SECTION, STATES.SECTION_DOCKED,
      STATES.FLOATING, STATES.INITIAL,
    ]);
  });

  it('the state depends on the position only (a jump gives the same result as scrolling)', () => {
    assert.deepEqual(home(3100), home(3100));
    assert.equal(home(MAX).state, STATES.FOOTER_DOCKED);
    assert.equal(home(0).state, STATES.INITIAL);
  });

  it('every state can become HIDDEN and back', () => {
    Object.values(STATES).filter((s) => s !== STATES.HIDDEN).forEach((s) => {
      assert.ok(TRANSITIONS[s].includes(STATES.HIDDEN), `${s} -> hidden`);
      assert.ok(TRANSITIONS[STATES.HIDDEN].includes(s), `hidden -> ${s}`);
    });
  });
});

describe('HIDDEN', () => {
  it('while the header menu is open nothing floats; the state comes back when it closes', () => {
    const r = home(3100, { suppressed: true });
    assert.equal(r.state, STATES.HIDDEN);
    assert.equal(r.owner, -1);
    assert.equal(home(3100).state, STATES.FLOATING_AFTER_SECTION);
  });

  it('when only Canvases that dock but never float were passed', () => {
    const resolve = page([slot(500, { floats: false }), slot(6000)], ['hero', 'footer']);
    assert.equal(resolve(2000).state, STATES.HIDDEN);
    assert.equal(resolve(0).state, STATES.INITIAL);
  });
});

describe('page variations', () => {
  it('a Docks only section Canvas is a stop; the hero floats on after it', () => {
    const resolve = page(
      [slot(500), slot(3000, { floats: false }), slot(6000)],
      ['hero', 'section', 'footer'],
    );
    assert.equal(resolve(arrival(3000)).state, STATES.SECTION_DOCKED);
    const after = resolve(3100);
    assert.equal(after.owner, 0);
    assert.equal(after.state, STATES.FLOATING_AFTER_SECTION);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('a Primary dock floats from the top and docks at the Canvases in place', () => {
    const resolve = page([PRIMARY, slot(3000), slot(6000)], [null, 'section', 'footer']);
    const top = resolve(0);
    assert.equal(top.state, STATES.FLOATING);
    assert.equal(top.owner, 0);
    assert.equal(resolve(arrival(3000)).state, STATES.SECTION_DOCKED);
    assert.equal(resolve(3100).owner, 0);
    assert.equal(resolve(arrival(6000)).state, STATES.FOOTER_DOCKED);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('no intermediate Canvas: FLOATING straight to FOOTER_DOCKED and back', () => {
    const resolve = page([slot(500), slot(6000)], ['hero', 'footer']);
    assert.equal(resolve(3000).state, STATES.FLOATING);
    assert.equal(resolve(MAX).state, STATES.FOOTER_DOCKED);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('no footer Canvas: the floating row is lifted to stay above the footer', () => {
    const resolve = page([slot(500), slot(3000)], ['hero', 'section']);
    const low = resolve(5000);
    assert.equal(low.state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(low.lift, 5000 + 1000 - 5800);
    assert.equal(resolve(4000).lift, 0);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('no footer at all (Hide Footer: footerTop null): the floating row is never lifted', () => {
    const resolve = page([slot(500)], ['header'], { footerTop: null });
    for (let y = 0; y <= MAX; y += 100) assert.equal(resolve(y).lift, 0, `y ${y}`);
    assert.equal(resolve(MAX).state, STATES.FLOATING);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('a Canvas only in the footer: INITIAL until it docks', () => {
    const resolve = page([slot(6000)], ['footer']);
    assert.equal(resolve(1000).state, STATES.INITIAL);
    assert.equal(resolve(MAX).state, STATES.FOOTER_DOCKED);
  });

  it('two Canvases on screen: the one nearest to the floating position is docked', () => {
    const resolve = page([slot(500), slot(800), slot(6000)], ['hero', 'section', 'footer']);
    const top = resolve(0);
    assert.equal(top.docked, 1);
    assert.equal(top.state, STATES.INITIAL);
    const lower = resolve(700);
    assert.equal(lower.docked, 1);
    assert.equal(lower.state, STATES.SECTION_DOCKED);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('a header Canvas and the hero on screen together: INITIAL until the header Canvas leaves', () => {
    const resolve = page([slot(200), slot(600), slot(6000)], ['header', 'section', 'footer']);
    assert.equal(resolve(0).state, STATES.INITIAL);
    assert.equal(resolve(300).state, STATES.SECTION_DOCKED);
    assert.equal(resolve(800).state, STATES.FLOATING_AFTER_SECTION);
    assert.deepEqual(walk(resolve).bad, []);
  });

  it('a short page: the footer Canvas docks at the bottom even before the dock line', () => {
    const resolve = page(
      [slot(500), slot(2350)],
      ['hero', 'footer'],
      { documentHeight: 2450, footerTop: 2200 },
    );
    assert.equal(resolve(1450).state, STATES.FOOTER_DOCKED);
  });
});

describe('the header Canvas at the bottom of the window', () => {
  const OFFSET = 52;
  const LINE = VH - OFFSET - ROW;
  const header = (top) => slot(top, { inHeader: true });
  const places = ['header', 'section', 'footer'];
  const site = page([header(LINE), slot(3000), slot(6000)], places, { offset: OFFSET });

  it('INITIAL at the top of the page: in place at the dock line (the bottom of the first screen)', () => {
    const r = site(0);
    assert.equal(r.state, STATES.INITIAL);
    assert.equal(r.docked, 0);
    assert.equal(r.owner, -1);
  });

  it('FLOATING as soon as it would move up: the same row, fixed at the same bottom offset', () => {
    assert.equal(site(1).state, STATES.INITIAL);
    const r = site(10);
    assert.equal(r.state, STATES.FLOATING);
    assert.equal(r.owner, 0);
    assert.equal(r.docked, -1);
    assert.equal(site(400).state, STATES.FLOATING);
  });

  it('back to INITIAL when scrolled back to the top', () => {
    assert.equal(site(500).state, STATES.FLOATING);
    assert.equal(site(0).state, STATES.INITIAL);
  });

  describe('over a hero shorter than the window (Figma tablet and mobile)', () => {
    const REST = 756;
    const short = page([header(REST), slot(3000), slot(6000)], places, { offset: OFFSET });

    it('INITIAL at the top of the page: docked on the hero, nothing floats', () => {
      const r = short(0);
      assert.equal(r.state, STATES.INITIAL);
      assert.equal(r.docked, 0);
      assert.equal(r.owner, -1);
      assert.equal(short(1).state, STATES.INITIAL);
    });

    it('FLOATING as soon as the page scrolls (it glides down to the bottom of the window)', () => {
      [5, 20, 200, 956].forEach((y) => {
        const r = short(y);
        assert.equal(r.state, STATES.FLOATING, `y ${y}`);
        assert.equal(r.owner, 0);
        assert.equal(r.docked, -1);
      });
    });

    it('docks on the hero again when scrolled back to the top', () => {
      assert.equal(short(300).state, STATES.FLOATING);
      assert.equal(short(0).state, STATES.INITIAL);
    });

    it('then the journey as before (section, after it, footer), only allowed transitions', () => {
      assert.equal(short(2124).state, STATES.SECTION_DOCKED);
      assert.equal(short(3100).state, STATES.FLOATING_AFTER_SECTION);
      assert.equal(short(5124).state, STATES.FOOTER_DOCKED);
      const { states, bad } = walk(short);
      assert.deepEqual(bad, []);
      assert.equal(states[0], STATES.INITIAL);
      assert.equal(states.at(-1), STATES.INITIAL);
    });

    it('at most one Canvas floats, never while one is docked', () => {
      oneFloatsAtMost(short);
    });

    it('a hero that fills the window (row at the dock line) behaves as before', () => {
      const full = page([header(875), slot(3000), slot(6000)], places, { offset: OFFSET });
      assert.equal(full(0).state, STATES.INITIAL);
      assert.equal(full(10).state, STATES.FLOATING);
    });
  });

  it('then section docking, floating after it and the footer stop as before, both directions', () => {
    assert.equal(site(2124).state, STATES.SECTION_DOCKED);
    assert.equal(site(3100).state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(site(5124).state, STATES.FOOTER_DOCKED);
    const { states, bad } = walk(site);
    assert.deepEqual(bad, []);
    assert.equal(states[0], STATES.INITIAL);
    assert.equal(states.at(-1), STATES.INITIAL);
  });

  it('at most one Canvas floats, never while one is docked', () => {
    oneFloatsAtMost(site);
  });

  it('a Canvas in the hero section (not the header) keeps its place until it leaves the screen', () => {
    const resolve = page(
      [slot(850), slot(3000), slot(6000)],
      ['hero', 'section', 'footer'],
      { offset: OFFSET },
    );
    assert.equal(resolve(0).state, STATES.INITIAL);
    assert.equal(resolve(400).state, STATES.INITIAL);
  });
});

describe('a row in place that holds focus (focused)', () => {
  const y = arrival(3000) - 60;

  it('without focus: the hero row floats and the section row is approaching', () => {
    const r = home(y);
    assert.equal(r.state, STATES.FLOATING);
    assert.equal(r.owner, 0);
    assert.equal(r.approaching, 1);
  });

  it('focus on the section row: it docks at once, nothing floats (one row on screen)', () => {
    const r = home(y, { focused: 1 });
    assert.equal(r.state, STATES.SECTION_DOCKED);
    assert.equal(r.owner, -1);
    assert.equal(r.docked, 1);
  });

  it('focus on the footer row coming up: the footer docks, nothing floats', () => {
    const r = home(5036, { focused: 2 });
    assert.equal(r.state, STATES.FOOTER_DOCKED);
    assert.equal(r.owner, -1);
  });

  it('a focused row off screen changes nothing', () => {
    assert.deepEqual(home(1696, { focused: 2 }), home(1696));
  });
});
