/*
 * Unit tests of the Conversation Canvas floating journey
 * (blocks/tcs-content/conversation-canvas/canvas-journey.js).
 * Run: node --test test/
 *
 * The window is 900px high, a row is 72px high and floats 24px above the window bottom,
 * so the dock line (top of a floating row) is at 900 - 24 - 72 = 804px.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AT_LINE, ROLES, STATES, assignRoles, isCompact, resolveJourney,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-journey.js';

const VIEWPORT = 900;
const OFFSET = 24;
const ROW = 72;

/** A Canvas whose search bar slot starts at `top` in the page. */
const canvas = (role, top, { floats = true } = {}) => ({
  role, floats, top, bottom: top + ROW, rowHeight: ROW,
});
const dock = () => ({
  role: ROLES.DOCK, floats: true, top: null, bottom: null, rowHeight: ROW,
});

/** A page: hero Canvas at 430 (a short hero), section Canvas at 2400, footer Canvas at 3800. */
const PAGE = [canvas(ROLES.HEADER, 430), canvas(ROLES.SECTION, 2400), canvas(ROLES.FOOTER, 3800)];

const at = (scrollY, canvases = PAGE, extra = {}) => resolveJourney({
  scrollY,
  viewportHeight: VIEWPORT,
  documentHeight: 4400,
  offset: OFFSET,
  canvases,
  ...extra,
});

describe('roles', () => {
  it('come from the placement on the page', () => {
    const roles = assignRoles([
      { inFirstSection: true },
      {},
      { primary: true },
      { inFooter: true },
    ]);
    assert.deepEqual(roles, [ROLES.HEADER, ROLES.SECTION, ROLES.DOCK, ROLES.FOOTER]);
  });

  it('only the last footer Canvas is the footer stop; a header Canvas is always header', () => {
    const roles = assignRoles([{ inHeader: true }, { inFooter: true }, { inFooter: true }]);
    assert.deepEqual(roles, [ROLES.HEADER, ROLES.SECTION, ROLES.FOOTER]);
  });

  it('a first Canvas outside the opening section is a section', () => {
    assert.deepEqual(assignRoles([{}, {}]), [ROLES.SECTION, ROLES.SECTION]);
  });
});

describe('journey', () => {
  it('starts docked in the hero', () => {
    assert.deepEqual(at(0), {
      state: STATES.INITIAL, owner: -1, docked: 0, approaching: -1, lift: 0,
    });
  });

  it('shows no bar before the place it is authored (a Canvas below the first screen)', () => {
    // a hero Canvas low in a long opening section, and a Canvas in the middle of the page
    [canvas(ROLES.HEADER, 2400), canvas(ROLES.SECTION, 2400)].forEach((low) => {
      const start = at(0, [low, canvas(ROLES.FOOTER, 3800)]);
      assert.equal(start.owner, -1); // nothing floats
      assert.equal(start.docked, -1); // and it stays in its place in the page
      // it floats only once the page has scrolled past its place
      assert.equal(at(2400 - 804 + AT_LINE + 1, [low, canvas(ROLES.FOOTER, 3800)]).owner, 0);
    });
  });

  it('a short hero bar floats once scrolled more than AT_LINE px', () => {
    assert.equal(at(AT_LINE).state, STATES.INITIAL);
    const result = at(AT_LINE + 1);
    assert.equal(result.state, STATES.FLOATING);
    assert.equal(result.owner, 0);
  });

  it('the next Canvas hides its bar while the floating one lands on it', () => {
    const result = at(2400 - VIEWPORT + 40); // its slot is 40px into the window
    assert.equal(result.state, STATES.FLOATING);
    assert.equal(result.approaching, 1);
  });

  it('docks on a section Canvas, then floats as that Canvas', () => {
    assert.equal(at(2400 - 804).state, STATES.SECTION_DOCKED);
    assert.equal(at(2400 - 804).docked, 1);
    const after = at(2400 + ROW + 10);
    assert.equal(after.state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(after.owner, 1);
  });

  it('docks on the footer Canvas at the end', () => {
    const result = at(3800 - 804);
    assert.equal(result.state, STATES.FOOTER_DOCKED);
    assert.equal(result.docked, 2);
  });

  it('a jump (anchor link, End key) gives the right state at once', () => {
    // straight from the top to below the section Canvas, before the footer Canvas comes up
    assert.equal(at(2900).state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(at(2900).owner, 1);
  });

  it('is hidden while something covers the page', () => {
    assert.equal(at(0, PAGE, { suppressed: true }).state, STATES.HIDDEN);
    assert.equal(at(1000, PAGE, { suppressed: true }).state, STATES.HIDDEN);
  });

  it('floats on as the section Canvas as soon as the page scrolls past it', () => {
    const result = at(2400 - 804 + AT_LINE + 1); // the slot is 3px above the dock line
    assert.equal(result.state, STATES.FLOATING_AFTER_SECTION);
    assert.equal(result.owner, 1);
    assert.equal(result.docked, -1);
  });

  it('a "Stays in place" bar stays docked until its slot leaves the window', () => {
    const page = [canvas(ROLES.HEADER, 430), canvas(ROLES.SECTION, 2400, { floats: false })];
    const result = at(2400 - 400, page); // the slot is 400px into the window
    assert.equal(result.state, STATES.SECTION_DOCKED);
    assert.equal(result.docked, 1);
  });

  it('nothing floats when only "Stays in place" Canvases were passed', () => {
    const page = [canvas(ROLES.SECTION, 1000, { floats: false }), canvas(ROLES.SECTION, 3000)];
    const result = at(1500, page);
    assert.equal(result.owner, -1);
    assert.equal(result.state, STATES.HIDDEN);
  });

  it('skips Canvases that are not shown', () => {
    const hidden = { ...canvas(ROLES.SECTION, 0), top: null, bottom: null };
    const page = [canvas(ROLES.HEADER, 430), hidden];
    assert.equal(at(2000, page).owner, 0);
  });
});

describe('Primary (sticky) dock', () => {
  it('floats from the top of the page', () => {
    const result = at(0, [dock(), canvas(ROLES.SECTION, 2400)]);
    assert.equal(result.state, STATES.FLOATING);
    assert.equal(result.owner, 0);
  });

  it('yields while a section Canvas is docked on screen', () => {
    const result = at(2400 - 804, [dock(), canvas(ROLES.SECTION, 2400)]);
    assert.equal(result.owner, -1);
    assert.equal(result.docked, 1);
  });
});

describe('footer lift', () => {
  it('lifts the floating bar above the footer when there is no footer Canvas', () => {
    const page = [canvas(ROLES.HEADER, 430)];
    const result = at(3000, page, { footerTop: 3700 }); // footer top 200px above the window bottom
    assert.equal(result.lift, 200);
  });

  it('no lift without a footer (Hide Footer) or with a footer Canvas', () => {
    assert.equal(at(3000, [canvas(ROLES.HEADER, 430)], { footerTop: null }).lift, 0);
    assert.equal(at(3000, PAGE, { footerTop: 3700 }).lift, 0);
  });
});

describe('search bar width', () => {
  it('is full width at the page header and on the footer', () => {
    assert.equal(isCompact({ role: ROLES.HEADER, floating: false }), false);
    assert.equal(isCompact({ role: ROLES.FOOTER, floating: false }), false);
  });

  it('is a little narrower while floating and on section Canvases', () => {
    assert.equal(isCompact({ role: ROLES.HEADER, floating: true }), true);
    assert.equal(isCompact({ role: ROLES.SECTION, floating: false }), true);
    assert.equal(isCompact({ role: ROLES.SECTION, floating: true }), true);
  });

  it('the Primary dock keeps its width', () => {
    assert.equal(isCompact({ role: ROLES.DOCK, floating: true }), false);
  });
});
