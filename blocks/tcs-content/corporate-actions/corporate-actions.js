import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  formatDate, headingTag, monthName, normalizeItemsPerPage, normalizeKey, normalizeTitleType,
  pageWindow, parseDate, safeHttpUrl,
} from './corporate-actions-config.js';

/*
 * Corporate Actions (Figma TCS Design System V2, 8826:12711): a title, a year
 * dropdown, filter chips (the chosen year and the months that have
 * documents), a round clear-filters button, the list of downloadable PDFs
 * (date | title | download) and Previous / page / Next pagination.
 * Content contract: key-value settings rows, then one row per Corporate
 * Action: year | document title | PDF link | date (optional; items saved
 * before it have three cells). Without a date the row shows the year.
 */

let corporateActionsCount = 0;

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
  const titleText = textOf('title');
  const titleType = normalizeTitleType(textOf('titletype', 'heading1'));
  const yearLabel = textOf('yearlabel', 'Year');
  const filtersLabel = textOf('filterslabel', 'Filters');
  const clearFiltersLabel = textOf('clearfilterslabel', 'Clear Filters');
  const previousLabel = textOf('previouslabel', 'Previous');
  const nextLabel = textOf('nextlabel', 'Next');
  const paginationLabel = textOf('paginationlabel', 'Pages');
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

  // the items, in authored order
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

    const download = document.createElement('a');
    download.className = 'corporate-actions-download';
    download.href = href;
    download.setAttribute('download', '');
    moveInstrumentation(pdfCell, download);
    const name = document.createElement('span');
    name.className = 'corporate-actions-item-title';
    name.textContent = title;
    download.append(name, iconOf(['downloadicon'], 'corporate-actions-download-icon'));

    element.append(when, download);
    return {
      element, year, month: date?.month,
    };
  }).filter(Boolean);

  // controls: year dropdown, then the filters row
  const controls = document.createElement('div');
  controls.className = 'corporate-actions-controls';

  const yearField = document.createElement('div');
  yearField.className = 'corporate-actions-year';
  const select = document.createElement('select');
  select.id = `${id}-year`;
  select.className = 'corporate-actions-select';
  select.setAttribute('aria-label', yearLabel);
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = yearLabel;
  select.append(allOption);
  [...new Set(items.map((item) => item.year))]
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    .forEach((year) => {
      const option = document.createElement('option');
      option.value = year;
      option.textContent = year;
      select.append(option);
    });
  yearField.append(select);

  const filters = document.createElement('div');
  filters.className = 'corporate-actions-filters';
  filters.setAttribute('role', 'group');
  const filtersText = document.createElement('span');
  filtersText.id = `${id}-filters`;
  filtersText.className = 'corporate-actions-filters-label';
  filtersText.textContent = filtersLabel;
  filters.setAttribute('aria-labelledby', filtersText.id);
  const chips = document.createElement('div');
  chips.className = 'corporate-actions-chips';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'corporate-actions-clear';
  clear.setAttribute('aria-label', clearFiltersLabel);
  clear.title = clearFiltersLabel;
  clear.append(iconOf(['filtersicon', 'fitlersicon'], 'corporate-actions-clear-icon'));
  filters.append(filtersText, chips, clear);
  controls.append(yearField, filters);

  const list = document.createElement('ul');
  list.className = 'corporate-actions-list';
  list.append(...items.map((item) => item.element));

  const status = document.createElement('p');
  status.className = 'corporate-actions-status';
  status.setAttribute('role', 'status');

  const pagination = document.createElement('nav');
  pagination.className = 'corporate-actions-pagination';
  pagination.setAttribute('aria-label', paginationLabel);

  const state = { year: '', months: new Set(), page: 1 };

  const chip = (label, pressed, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'corporate-actions-chip';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(pressed));
    button.addEventListener('click', onClick);
    return button;
  };

  const pageButton = (label, page, options = {}) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = options.className || 'corporate-actions-page';
    button.dataset.page = options.key || String(page);
    if (options.text) {
      button.append(options.text);
    } else {
      button.textContent = label;
    }
    if (options.ariaLabel) button.setAttribute('aria-label', options.ariaLabel);
    if (options.current) button.setAttribute('aria-current', 'page');
    if (options.disabled) button.disabled = true;
    // eslint-disable-next-line no-use-before-define
    button.addEventListener('click', () => { state.page = page; render(pagination); });
    return button;
  };

  function renderChips() {
    const months = [...new Set(items
      .filter((item) => !state.year || item.year === state.year)
      .map((item) => item.month)
      .filter(Boolean))].sort((a, b) => a - b);
    [...state.months].forEach((month) => {
      if (!months.includes(month)) state.months.delete(month);
    });
    const buttons = [];
    // eslint-disable-next-line no-use-before-define
    const update = () => { state.page = 1; render(chips); };
    if (state.year) {
      buttons.push(chip(state.year, true, () => { state.year = ''; select.value = ''; update(); }));
    }
    months.forEach((month) => {
      buttons.push(chip(monthName(month, locale), state.months.has(month), () => {
        if (state.months.has(month)) state.months.delete(month);
        else state.months.add(month);
        update();
      }));
    });
    chips.replaceChildren(...buttons);
  }

  function renderPagination(pages) {
    if (pages <= 1) {
      pagination.hidden = true;
      pagination.replaceChildren();
      return;
    }
    pagination.hidden = false;
    const arrow = (direction, label) => {
      const text = document.createDocumentFragment();
      const icon = document.createElement('span');
      icon.className = `corporate-actions-page-arrow corporate-actions-page-arrow-${direction}`;
      icon.setAttribute('aria-hidden', 'true');
      const words = document.createElement('span');
      words.textContent = label;
      if (direction === 'previous') text.append(icon, words);
      else text.append(words, icon);
      return text;
    };
    const buttons = [pageButton(previousLabel, state.page - 1, {
      className: 'corporate-actions-page-step',
      key: 'previous',
      text: arrow('previous', previousLabel),
      disabled: state.page === 1,
    })];
    pageWindow(state.page, pages).forEach((page) => {
      if (page === 'gap') {
        const gap = document.createElement('span');
        gap.className = 'corporate-actions-page-gap';
        gap.textContent = '…';
        gap.setAttribute('aria-hidden', 'true');
        buttons.push(gap);
        return;
      }
      buttons.push(pageButton(String(page), page, {
        ariaLabel: `${paginationLabel} ${page}`, current: page === state.page,
      }));
    });
    buttons.push(pageButton(nextLabel, state.page + 1, {
      className: 'corporate-actions-page-step',
      key: 'next',
      text: arrow('next', nextLabel),
      disabled: state.page === pages,
    }));
    pagination.replaceChildren(...buttons);
  }

  /** shows the filtered page; keeps focus on the control that was used */
  function render(from) {
    const focused = from?.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused?.dataset.page;
    const focusText = focused?.textContent;

    renderChips();
    const matches = items.filter((item) => (!state.year || item.year === state.year)
      && (!state.months.size || state.months.has(item.month)));
    const pages = perPage ? Math.max(1, Math.ceil(matches.length / perPage)) : 1;
    state.page = Math.min(Math.max(state.page, 1), pages);
    const shown = perPage
      ? matches.slice((state.page - 1) * perPage, state.page * perPage)
      : matches;
    items.forEach((item) => { item.element.hidden = !shown.includes(item); });
    status.hidden = matches.length > 0;
    status.textContent = matches.length ? '' : 'No corporate actions found.';
    renderPagination(pages);

    if (!focused) return;
    if (from === pagination) {
      const target = pagination.querySelector(`[data-page="${focusKey}"]:not(:disabled)`)
        || pagination.querySelector('[aria-current="page"]');
      target?.focus();
    } else if (from === chips) {
      const target = [...chips.children].find((button) => button.textContent === focusText);
      (target || select).focus();
    }
  }

  select.addEventListener('change', () => {
    state.year = select.value;
    state.months.clear();
    state.page = 1;
    render();
  });
  clear.addEventListener('click', () => {
    state.year = '';
    state.months.clear();
    state.page = 1;
    select.value = '';
    render();
    select.focus();
  });

  block.replaceChildren(heading, controls, list, status, pagination);
  render();
  if (!items.length && isEditor()) {
    const note = document.createElement('p');
    note.className = 'corporate-actions-empty';
    note.textContent = 'Corporate Actions: add Corporate Action items.';
    block.append(note);
  }
}
