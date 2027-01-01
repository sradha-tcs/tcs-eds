/**
 * Form block, the site calendar of date fields (theme TCS): a toggle button next to the date
 * input opens a month grid (round days, the chosen day a blue circle, today ringed; days outside
 * the field's min / max not available). Keyboard: arrows move by day / week, Page Up / Page Down
 * by month, Shift + Page Up / Page Down by year (dates of birth), Home / End to the week's start
 * / end, Enter or Space chooses, Escape closes and returns to the toggle. Typing the date in the
 * input keeps working (it stays a date input).
 */
import {
  dateValueOf, parseISODate, toISODate,
} from './tcs-dates.js';
import { t } from './tcs-utils.js';

/**
 * The weeks of a month (Monday first), each day as { iso, day, inMonth }.
 * @param {number} year
 * @param {number} month 0 to 11
 * @returns {{ iso: string, day: number, inMonth: boolean }[][]}
 */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset);
  const weeks = [];
  for (let week = 0; week < 6; week += 1) {
    const days = [];
    for (let index = 0; index < 7; index += 1) {
      const offsetDays = start.getDate() + week * 7 + index;
      const date = new Date(start.getFullYear(), start.getMonth(), offsetDays);
      days.push({ iso: toISODate(date), day: date.getDate(), inMonth: date.getMonth() === month });
    }
    if (week > 3 && !days.some((day) => day.inMonth)) break;
    weeks.push(days);
  }
  return weeks;
}

/** True when a YYYY-MM-DD day is within min / max ('' for no limit). */
export function isAvailable(iso, min, max) {
  return (!min || iso >= min) && (!max || iso <= max);
}

const CALENDAR_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><rect x="3.75" y="5.25" width="16.5" height="15" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.75 9.75h16.5M8.25 3v4.5M15.75 3v4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const CHEVRON = (direction) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="${direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// the open calendar (one at a time); a popup removed by a re-render no longer counts
let openCalendar;
let outsideClickListener = false;

/**
 * A new element with attributes and text (no HTML parsing of the values, SEC-01).
 * @param {string} tag
 * @param {object} [attributes] Attribute values; `false` / `null` / `undefined` are left out
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function create(tag, attributes = {}, text = '') {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => {
    if (value !== false && value !== null && value !== undefined) element.setAttribute(name, value);
  });
  if (text) element.textContent = text;
  return element;
}

/** A button with a static (developer-written) SVG icon and an accessible name. */
function iconButton(className, svg, label, attributes = {}) {
  const button = create('button', {
    type: 'button', class: className, 'aria-label': label, ...attributes,
  });
  button.innerHTML = svg; // static SVG only
  return button;
}

function closeCalendar(returnFocus = true) {
  if (!openCalendar) return;
  if (!openCalendar.popup.isConnected) {
    openCalendar = undefined;
    return;
  }
  const { popup, toggle } = openCalendar;
  popup.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
  if (returnFocus) toggle.focus();
  openCalendar = undefined;
}

function choose(input, iso) {
  // with a display format the runtime turns the input into a date input while it has focus
  const formatted = input.hasAttribute('edit-value');
  if (formatted) input.focus();
  input.value = iso;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  if (formatted) {
    input.setAttribute('edit-value', iso);
    input.blur();
  }
}

function render(state) {
  const {
    popup, input, view,
  } = state;
  const today = toISODate(new Date());
  const { min, max } = input;
  const value = dateValueOf(input);
  const locale = document.documentElement.lang || undefined;
  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  popup.querySelector('.form-calendar-month').textContent = monthLabel;
  const grid = monthGrid(view.year, view.month);
  const head = create('tr');
  grid[0].forEach(({ iso }) => {
    const date = parseISODate(iso);
    head.append(create('th', {
      scope: 'col', abbr: date.toLocaleDateString(locale, { weekday: 'long' }),
    }, date.toLocaleDateString(locale, { weekday: 'narrow' })));
  });
  const rows = grid.map((week) => {
    const row = create('tr');
    week.forEach(({ iso, day, inMonth }) => {
      const available = isAvailable(iso, min, max);
      const label = parseISODate(iso).toLocaleDateString(locale, {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      });
      const classes = ['form-calendar-day', inMonth ? '' : 'is-outside', iso === today ? 'is-today' : '', iso === value ? 'is-selected' : ''].filter(Boolean).join(' ');
      const cell = create('td');
      cell.append(create('button', {
        type: 'button',
        class: classes,
        'data-date': iso,
        tabindex: '-1',
        'aria-label': available ? label : `${label}, ${t('dateUnavailable')}`,
        'aria-pressed': iso === value && 'true',
        'aria-current': iso === today && 'date',
        'aria-disabled': !available && 'true',
      }, String(day)));
      row.append(cell);
    });
    return row;
  });
  popup.querySelector('thead').replaceChildren(head);
  popup.querySelector('tbody').replaceChildren(...rows);
  const focusDate = state.focus;
  const target = popup.querySelector(`[data-date="${focusDate}"]`)
    || popup.querySelector('.is-selected') || popup.querySelector('.form-calendar-day:not(.is-outside)');
  if (target) target.tabIndex = 0;
  return target;
}

function moveFocus(state, days, months = 0) {
  const base = parseISODate(state.focus) || new Date();
  const date = months
    ? new Date(base.getFullYear(), base.getMonth() + months, Math.min(base.getDate(), 28))
    : new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  state.focus = toISODate(date);
  state.view = { year: date.getFullYear(), month: date.getMonth() };
  render(state)?.focus();
}

function build(input) {
  const wrapper = input.closest('.field-wrapper');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'form-calendar-toggle';
  // named after its field, so two date fields' buttons are told apart ("Choose a date, Start")
  const fieldLabel = wrapper?.querySelector(':scope > .field-label')?.textContent.trim();
  const name = fieldLabel ? `${t('chooseDate')}, ${fieldLabel}` : t('chooseDate');
  toggle.setAttribute('aria-label', name);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = CALENDAR_ICON;
  const popup = document.createElement('div');
  popup.className = 'form-calendar';
  popup.id = `${input.id}-calendar`;
  popup.hidden = true;
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', name);
  toggle.setAttribute('aria-controls', popup.id);
  const header = create('div', { class: 'form-calendar-header' });
  header.append(
    iconButton('form-calendar-nav', CHEVRON('left'), t('previousMonth'), { 'data-step': '-1' }),
    create('p', { class: 'form-calendar-month', 'aria-live': 'polite' }),
    iconButton('form-calendar-nav', CHEVRON('right'), t('nextMonth'), { 'data-step': '1' }),
  );
  const table = create('table', { class: 'form-calendar-grid', role: 'grid' });
  table.append(create('thead'), create('tbody'));
  const footer = create('div', { class: 'form-calendar-footer' });
  footer.append(
    create('button', { type: 'button', class: 'form-calendar-today' }, t('today')),
    create('button', { type: 'button', class: 'form-calendar-clear' }, t('clearDate')),
  );
  popup.replaceChildren(header, table, footer);
  input.insertAdjacentElement('afterend', toggle);
  toggle.insertAdjacentElement('afterend', popup);
  wrapper?.classList.add('has-calendar');

  const state = { popup, input, toggle };
  const open = () => {
    if (openCalendar && openCalendar.popup !== popup) closeCalendar(false);
    const today = toISODate(new Date());
    let start = parseISODate(dateValueOf(input)) ? dateValueOf(input) : today;
    if (!isAvailable(start, input.min, input.max)) {
      start = input.min && start < input.min ? input.min : (input.max || start);
    }
    const date = parseISODate(start);
    state.focus = start;
    state.view = { year: date.getFullYear(), month: date.getMonth() };
    popup.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    openCalendar = state;
    render(state)?.focus();
  };

  toggle.addEventListener('click', () => (popup.hidden ? open() : closeCalendar()));
  popup.addEventListener('click', (event) => {
    const nav = event.target.closest('.form-calendar-nav');
    if (nav) {
      moveFocus(state, 0, Number(nav.dataset.step));
      nav.focus();
      return;
    }
    if (event.target.closest('.form-calendar-today')) {
      const today = toISODate(new Date());
      if (isAvailable(today, input.min, input.max)) {
        choose(input, today);
        closeCalendar();
      }
      return;
    }
    if (event.target.closest('.form-calendar-clear')) {
      choose(input, '');
      closeCalendar();
      return;
    }
    const day = event.target.closest('.form-calendar-day');
    if (day && day.getAttribute('aria-disabled') !== 'true') {
      choose(input, day.dataset.date);
      closeCalendar();
    }
  });
  popup.addEventListener('keydown', (event) => {
    const keys = {
      ArrowLeft: [-1],
      ArrowRight: [1],
      ArrowUp: [-7],
      ArrowDown: [7],
      PageUp: [0, -1],
      PageDown: [0, 1],
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeCalendar();
    } else if (event.target.closest('.form-calendar-day') && keys[event.key]) {
      event.preventDefault();
      const [days, months = 0] = keys[event.key];
      moveFocus(state, days, event.shiftKey && months ? months * 12 : months);
    } else if (event.target.closest('.form-calendar-day') && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      const weekday = (parseISODate(state.focus).getDay() + 6) % 7;
      moveFocus(state, event.key === 'Home' ? -weekday : 6 - weekday);
    }
  });
}

/**
 * Adds the site calendar to the date inputs of a form (once each), with or without a display
 * format (the runtime then swaps the input between text and date).
 * @param {HTMLFormElement} form
 */
export function decorateCalendars(form) {
  form.querySelectorAll('.date-wrapper input:is([type="date"], [edit-value])').forEach((input) => {
    if (input.dataset.calendar === 'true' || input.readOnly) return;
    input.dataset.calendar = 'true';
    build(input);
  });
  if (!outsideClickListener) {
    // one document listener for every calendar of the page (a module flag, not page markup)
    outsideClickListener = true;
    document.addEventListener('click', (event) => {
      if (openCalendar && !openCalendar.popup.contains(event.target)
        && !openCalendar.toggle.contains(event.target)) closeCalendar(false);
    });
  }
}
