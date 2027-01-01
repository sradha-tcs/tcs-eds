import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  VISIBLE_YEARS, compareNewestFirst, formatDate, headingTag, normalizeItemsPerPage, normalizeKey,
  normalizeTitleType, pageWindow, parseDate, safeHttpUrl,
} from './corporate-actions-config.js';

/*
 * Corporate Actions: the look of Figma (TCS Design System V2, 8826:12711), the
 * behaviour of tcs.com (investor-relations/view-all-corporate-actions):
 * - a Year button opens a panel of year tags (several can be chosen; the
 *   first 5 until More), applied with Apply Filters or cleared;
 * - the applied years show as chips with a remove button, next to a round
 *   button that clears all filters;
 * - the documents, newest first (date | title | download), open in a new tab;
 * - "N results" and Previous / pages / Next (10 a page by default).
 * Content contract: key-value settings rows, then one row per Corporate
 * Action: year | document title | PDF link | date (optional; items saved
 * before it have three cells). Without a date the row shows the year.
 */

let corporateActionsCount = 0;

/**
 * A button with a class and text.
 * @param {string} className the class
 * @param {string} [text] the text
 * @returns {HTMLButtonElement}
 */
function button(className, text = '') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  return element;
}

/**
 * Decorates the block.
 * @param {Element} block The Corporate Actions block
 */
export default function decorate(block) {
  if (block.dataset.corporateActionsReady === 'true') return;
  block.dataset.corporateActionsReady = 'true';
  corporateActionsCount += 1;
  const id = `corporate-actions-${corporateActionsCount}`;
  const locale = document.documentElement.lang || 'en';

  const settings = {};
  const rows = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (cells.length === 2) {
      const [keyCell, valueCell] = cells;
      settings[normalizeKey(keyCell.textContent)] = valueCell;
    } else if (cells.length >= 3) {
      rows.push({ row, cells });
    }
  });

  const textOf = (key, fallback = '') => settings[key]?.textContent.trim() || fallback;
  const label = {
    year: textOf('yearlabel', 'Year'),
    filters: textOf('filterslabel', 'Filters'),
    clear: textOf('clearfilterslabel', 'Clear Filters'),
    apply: textOf('applyfilterslabel', 'Apply Filters'),
    more: textOf('morelabel', 'More'),
    less: textOf('lesslabel', 'Less'),
    remove: textOf('removefilterlabel', 'Remove'),
    result: textOf('resultlabel', 'result'),
    results: textOf('resultslabel', 'results'),
    noResults: textOf('noresultslabel', 'No corporate actions found.'),
    newTab: textOf('newtablabel', 'PDF, opens in a new tab'),
    previous: textOf('previouslabel', 'Previous'),
    next: textOf('nextlabel', 'Next'),
    pages: textOf('paginationlabel', 'Pages'),
  };
  const titleText = textOf('title');
  const titleType = normalizeTitleType(textOf('titletype', 'heading1'));
  const perPage = normalizeItemsPerPage(textOf('itemsperpage'));

  /** an authored icon (decorative), or a built-in masked icon when none */
  const iconOf = (keys, className) => {
    const icon = document.createElement('span');
    icon.className = className;
    icon.setAttribute('aria-hidden', 'true');
    const cell = keys.map((key) => settings[key]).find((found) => found?.querySelector('picture, img'));
    if (cell) {
      moveInstrumentation(cell, icon);
      icon.append(cell.querySelector('picture, img').cloneNode(true));
      icon.classList.add('corporate-actions-icon-authored');
    }
    return icon;
  };

  const heading = document.createElement(headingTag(titleType));
  heading.className = `corporate-actions-heading corporate-actions-${titleType}`;
  heading.textContent = titleText;
  if (!titleText) heading.hidden = true;

  // the documents, newest first
  const items = rows.map(({ row, cells }) => {
    const [yearCell, titleCell, pdfCell, dateCell] = cells;
    const date = parseDate(dateCell?.textContent);
    const year = yearCell.textContent.trim() || (date ? String(date.year) : '');
    const title = titleCell.textContent.trim();
    const link = pdfCell.querySelector('a[href]');
    const href = safeHttpUrl(link?.getAttribute('href') || pdfCell.textContent.trim());
    if (!year || !title || !href) return null;

    const element = document.createElement('li');
    element.className = 'corporate-actions-item';
    moveInstrumentation(row, element);

    const when = document.createElement('span');
    when.className = 'corporate-actions-item-date';
    if (date) {
      const time = document.createElement('time');
      time.dateTime = [date.year, date.month, date.day].map((part) => String(part).padStart(2, '0')).join('-');
      time.textContent = formatDate(date, locale);
      when.append(time);
    } else {
      when.textContent = year;
    }

    const open = document.createElement('a');
    open.className = 'corporate-actions-download';
    open.href = href;
    open.target = '_blank';
    open.rel = 'noopener';
    moveInstrumentation(pdfCell, open);
    const name = document.createElement('span');
    name.className = 'corporate-actions-item-title';
    name.textContent = title;
    const hint = document.createElement('span');
    hint.className = 'visually-hidden';
    hint.textContent = ` (${label.newTab})`;
    name.append(hint);
    open.append(name, iconOf(['downloadicon'], 'corporate-actions-download-icon'));

    element.append(when, open);
    return { element, year, date };
  }).filter(Boolean).sort(compareNewestFirst);

  const years = [...new Set(items.map((item) => item.year))]
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const state = {
    applied: new Set(), pending: new Set(), page: 1, open: false, more: false,
  };

  // Year button and its panel
  const yearField = document.createElement('div');
  yearField.className = 'corporate-actions-year';
  const toggle = button('corporate-actions-year-toggle');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', `${id}-years`);
  // the Year text, with the number of applied years after it
  const toggleText = document.createElement('span');
  toggleText.textContent = label.year;
  toggle.append(toggleText);

  const panel = document.createElement('div');
  panel.id = `${id}-years`;
  panel.className = 'corporate-actions-year-panel';
  panel.hidden = true;
  const tags = document.createElement('div');
  tags.className = 'corporate-actions-tags';
  tags.setAttribute('role', 'group');
  tags.setAttribute('aria-label', label.year);
  const tagButtons = years.map((year) => {
    const tag = button('corporate-actions-chip corporate-actions-tag', year);
    tag.dataset.year = year;
    tag.setAttribute('aria-pressed', 'false');
    tag.addEventListener('click', () => {
      if (state.pending.has(year)) state.pending.delete(year);
      else state.pending.add(year);
      // eslint-disable-next-line no-use-before-define
      renderPanel();
    });
    return tag;
  });
  tags.append(...tagButtons);
  const moreButton = button('corporate-actions-more', label.more);
  moreButton.setAttribute('aria-expanded', 'false');
  moreButton.hidden = years.length <= VISIBLE_YEARS;
  const actions = document.createElement('div');
  actions.className = 'corporate-actions-panel-actions';
  const applyButton = button('corporate-actions-apply', label.apply);
  const clearPending = button('corporate-actions-panel-clear', label.clear);
  actions.append(applyButton, clearPending);
  panel.append(tags, moreButton, actions);
  yearField.append(toggle, panel);

  // applied filters
  const filters = document.createElement('div');
  filters.className = 'corporate-actions-filters';
  filters.setAttribute('role', 'group');
  const filtersText = document.createElement('span');
  filtersText.id = `${id}-filters`;
  filtersText.className = 'corporate-actions-filters-label';
  filtersText.textContent = label.filters;
  filters.setAttribute('aria-labelledby', filtersText.id);
  const chips = document.createElement('div');
  chips.className = 'corporate-actions-chips';
  const clearAll = button('corporate-actions-clear');
  clearAll.setAttribute('aria-label', label.clear);
  clearAll.title = label.clear;
  clearAll.append(iconOf(['filtersicon', 'fitlersicon'], 'corporate-actions-clear-icon'));
  filters.append(filtersText, chips, clearAll);

  const controls = document.createElement('div');
  controls.className = 'corporate-actions-controls';
  controls.append(yearField, filters);

  const list = document.createElement('ul');
  list.className = 'corporate-actions-list';
  list.append(...items.map((item) => item.element));

  const empty = document.createElement('p');
  empty.className = 'corporate-actions-status';
  empty.textContent = label.noResults;

  const footer = document.createElement('div');
  footer.className = 'corporate-actions-footer';
  const results = document.createElement('p');
  results.className = 'corporate-actions-results';
  results.setAttribute('role', 'status');
  const pagination = document.createElement('nav');
  pagination.className = 'corporate-actions-pagination';
  pagination.setAttribute('aria-label', label.pages);
  footer.append(results, pagination);

  const same = (a, b) => a.size === b.size && [...a].every((year) => b.has(year));

  function renderPanel() {
    panel.hidden = !state.open;
    toggle.setAttribute('aria-expanded', String(state.open));
    tagButtons.forEach((tag, index) => {
      tag.setAttribute('aria-pressed', String(state.pending.has(tag.dataset.year)));
      tag.hidden = !state.more && index >= VISIBLE_YEARS;
    });
    moreButton.textContent = state.more ? label.less : label.more;
    moreButton.setAttribute('aria-expanded', String(state.more));
    applyButton.disabled = same(state.pending, state.applied);
    clearPending.disabled = !state.pending.size;
  }

  function pageButton(text, page, options = {}) {
    const element = button(options.className || 'corporate-actions-page');
    element.dataset.page = options.key || String(page);
    if (options.content) element.append(options.content);
    else element.textContent = text;
    if (options.ariaLabel) element.setAttribute('aria-label', options.ariaLabel);
    if (options.current) element.setAttribute('aria-current', 'page');
    if (options.disabled) element.disabled = true;
    // eslint-disable-next-line no-use-before-define
    element.addEventListener('click', () => { state.page = page; render({ focus: 'pagination' }); });
    return element;
  }

  function renderPagination(pages) {
    pagination.hidden = pages <= 1;
    if (pages <= 1) {
      pagination.replaceChildren();
      return;
    }
    const step = (direction, text) => {
      const content = document.createDocumentFragment();
      const arrow = document.createElement('span');
      arrow.className = `corporate-actions-page-arrow corporate-actions-page-arrow-${direction}`;
      arrow.setAttribute('aria-hidden', 'true');
      const words = document.createElement('span');
      words.textContent = text;
      if (direction === 'previous') content.append(arrow, words);
      else content.append(words, arrow);
      return content;
    };
    const controlsList = [pageButton(label.previous, state.page - 1, {
      className: 'corporate-actions-page-step',
      key: 'previous',
      content: step('previous', label.previous),
      disabled: state.page === 1,
    })];
    pageWindow(state.page, pages).forEach((page) => {
      if (page === 'gap') {
        const gap = document.createElement('span');
        gap.className = 'corporate-actions-page-gap';
        gap.textContent = '…';
        gap.setAttribute('aria-hidden', 'true');
        controlsList.push(gap);
        return;
      }
      controlsList.push(pageButton(String(page), page, {
        ariaLabel: `${label.pages} ${page}`, current: page === state.page,
      }));
    });
    controlsList.push(pageButton(label.next, state.page + 1, {
      className: 'corporate-actions-page-step',
      key: 'next',
      content: step('next', label.next),
      disabled: state.page === pages,
    }));
    pagination.replaceChildren(...controlsList);
  }

  function renderChips() {
    filters.hidden = !state.applied.size;
    chips.replaceChildren(...years.filter((year) => state.applied.has(year)).map((year) => {
      const chip = button('corporate-actions-chip corporate-actions-applied');
      chip.dataset.year = year;
      const hidden = document.createElement('span');
      hidden.className = 'visually-hidden';
      hidden.textContent = `${label.remove} `;
      const close = document.createElement('span');
      close.className = 'corporate-actions-chip-remove';
      close.setAttribute('aria-hidden', 'true');
      chip.append(hidden, year, close);
      chip.addEventListener('click', () => {
        const index = [...chips.children].indexOf(chip);
        state.applied.delete(year);
        state.pending = new Set(state.applied);
        state.page = 1;
        // eslint-disable-next-line no-use-before-define
        render({ focus: 'chip', index });
      });
      return chip;
    }));
    toggleText.textContent = state.applied.size ? `${label.year} (${state.applied.size})` : label.year;
  }

  /**
   * Shows the filtered page.
   * @param {{ focus?: string, index?: number }} [options] where focus goes
   *   after a control that is replaced was used
   */
  function render(options = {}) {
    const focusKey = document.activeElement?.dataset?.page;
    renderPanel();
    renderChips();
    const matches = items.filter((item) => !state.applied.size || state.applied.has(item.year));
    const pages = perPage ? Math.max(1, Math.ceil(matches.length / perPage)) : 1;
    state.page = Math.min(Math.max(state.page, 1), pages);
    const first = (state.page - 1) * perPage;
    const shown = perPage ? matches.slice(first, first + perPage) : matches;
    items.forEach((item) => { item.element.hidden = !shown.includes(item); });
    empty.hidden = matches.length > 0;
    results.textContent = `${matches.length} ${matches.length === 1 ? label.result : label.results}`;
    renderPagination(pages);

    if (options.focus === 'pagination') {
      (pagination.querySelector(`[data-page="${focusKey}"]:not(:disabled)`)
        || pagination.querySelector('[aria-current="page"]'))?.focus();
    } else if (options.focus === 'chip') {
      const next = chips.children[Math.min(options.index, chips.children.length - 1)];
      (next || toggle).focus();
    }
  }

  const closePanel = ({ restoreFocus }) => {
    if (!state.open) return;
    state.open = false;
    state.pending = new Set(state.applied);
    renderPanel();
    if (restoreFocus) toggle.focus();
  };

  toggle.addEventListener('click', () => {
    if (state.open) {
      closePanel({ restoreFocus: false });
      return;
    }
    state.open = true;
    state.pending = new Set(state.applied);
    renderPanel();
    tagButtons.find((tag) => !tag.hidden)?.focus();
  });
  moreButton.addEventListener('click', () => {
    state.more = !state.more;
    renderPanel();
    if (state.more) tagButtons[VISIBLE_YEARS]?.focus();
  });
  applyButton.addEventListener('click', () => {
    state.applied = new Set(state.pending);
    state.open = false;
    state.page = 1;
    render();
    toggle.focus();
  });
  clearPending.addEventListener('click', () => {
    state.pending.clear();
    renderPanel();
    tagButtons.find((tag) => !tag.hidden)?.focus();
  });
  clearAll.addEventListener('click', () => {
    state.applied.clear();
    state.pending.clear();
    state.page = 1;
    render();
    toggle.focus();
  });
  yearField.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !state.open) return;
    event.preventDefault();
    closePanel({ restoreFocus: true });
  });
  // a click or focus outside the Year button and panel closes the panel
  document.addEventListener('click', (event) => {
    if (!yearField.contains(event.target)) closePanel({ restoreFocus: false });
  });
  yearField.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !yearField.contains(event.relatedTarget)) {
      closePanel({ restoreFocus: false });
    }
  });

  block.replaceChildren(heading, controls, list, empty, footer);
  render();
  if (!items.length && isEditor()) {
    const note = document.createElement('p');
    note.className = 'corporate-actions-empty';
    note.textContent = 'Corporate Actions: add Corporate Action items.';
    block.append(note);
  }
}
