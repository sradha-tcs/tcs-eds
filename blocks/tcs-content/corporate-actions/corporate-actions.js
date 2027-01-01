import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import { normalizeKey, normalizeTitleType, safeHttpUrl } from './corporate-actions-config.js';

let corporateActionsCount = 0;

/**
 * Corporate Actions: a year filter and an authored list of downloadable PDFs.
 * Content contract: key-value settings rows, then one three-cell item row:
 * year | document title | PDF link.
 * @param {Element} block The Corporate Actions block
 */
export default function decorate(block) {
  if (block.dataset.corporateActionsReady === 'true') return;
  block.dataset.corporateActionsReady = 'true';
  corporateActionsCount += 1;
  const selectId = `corporate-actions-${corporateActionsCount}-year`;

  const settings = {};
  const items = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (cells.length === 2) {
      const [keyCell, valueCell] = cells;
      const key = normalizeKey(keyCell.textContent);
      settings[key] = valueCell;
    } else if (cells.length === 3) {
      items.push(cells);
    }
  });

  const textOf = (key, fallback = '') => settings[key]?.textContent.trim() || fallback;
  const titleText = textOf('title');
  const titleType = normalizeTitleType(textOf('titletype', 'h2'));
  const headingValue = ['h2', 'h3', 'h4', 'h5', 'h6'].includes(titleType)
    ? titleType
    : 'h2';
  const yearLabel = textOf('yearlabel', 'Year');
  const filtersLabel = textOf('filterslabel', 'Filters');
  const clearFiltersLabel = textOf('clearfilterslabel', 'Clear Filters');

  const iconOf = (keys, className) => {
    const keyList = Array.isArray(keys) ? keys : [keys];
    const cell = keyList.map((key) => settings[key]).find(Boolean);
    const source = cell?.querySelector('picture, img');
    if (!source) return null;
    const icon = document.createElement('span');
    icon.className = className;
    icon.setAttribute('aria-hidden', 'true');
    moveInstrumentation(cell, icon);
    icon.append(source.cloneNode(true));
    return icon;
  };

  const heading = document.createElement(headingValue);
  heading.className = 'corporate-actions-heading';
  heading.classList.add(`corporate-actions-${titleType}`);
  heading.textContent = titleText;
  if (!titleText) heading.hidden = true;

  const toolbar = document.createElement('div');
  toolbar.className = 'corporate-actions-toolbar';

  const filtersGroup = document.createElement('div');
  filtersGroup.className = 'corporate-actions-filter';

  const filterLabel = document.createElement('label');
  filterLabel.className = 'corporate-actions-filter-label';
  filterLabel.htmlFor = selectId;
  filterLabel.textContent = filtersLabel;

  const yearLabelText = document.createElement('span');
  yearLabelText.className = 'corporate-actions-year-label';
  yearLabelText.textContent = yearLabel;

  const select = document.createElement('select');
  select.id = selectId;
  select.className = 'corporate-actions-select';
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = 'All';
  select.append(allOption);

  const years = [...new Set(items
    .map((cells) => cells[0].textContent.trim())
    .filter(Boolean))]
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  years.forEach((year) => {
    const option = document.createElement('option');
    option.value = year;
    option.textContent = year;
    select.append(option);
  });

  const clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.className = 'corporate-actions-clear';
  clearButton.textContent = clearFiltersLabel;

  const filtersIcon = iconOf(['filtersicon', 'fitlersicon'], 'corporate-actions-filter-icon');
  const filterHeading = document.createElement('div');
  filterHeading.className = 'corporate-actions-filter-heading';
  if (filtersIcon) filterHeading.append(filtersIcon);
  filterHeading.append(filterLabel);
  filtersGroup.append(filterHeading, yearLabelText, select);

  const reloadIcon = iconOf('reloadicon', 'corporate-actions-reload-icon');
  if (reloadIcon) clearButton.prepend(reloadIcon);
  toolbar.append(filtersGroup, clearButton);

  const list = document.createElement('ul');
  list.className = 'corporate-actions-list';
  items.forEach((cells) => {
    const [yearCell, titleCell, pdfCell] = cells;
    const year = yearCell.textContent.trim();
    const title = titleCell.textContent.trim();
    const link = pdfCell.querySelector('a[href]');
    const href = safeHttpUrl(link?.getAttribute('href') || pdfCell.textContent.trim());
    if (!year || !title || !href) return;

    const item = document.createElement('li');
    item.className = 'corporate-actions-item';
    item.dataset.year = year;

    const yearElement = document.createElement('span');
    yearElement.className = 'corporate-actions-item-year';
    yearElement.textContent = year;

    const download = document.createElement('a');
    download.className = 'corporate-actions-download';
    download.href = href;
    download.setAttribute('download', '');

    const name = document.createElement('span');
    name.className = 'corporate-actions-item-title';
    name.textContent = title;
    const downloadIcon = iconOf('downloadicon', 'corporate-actions-download-icon');
    download.append(name);
    if (downloadIcon) download.append(downloadIcon);

    if (cells.every(Boolean)) moveInstrumentation(pdfCell, download);
    item.append(yearElement, download);
    list.append(item);
  });

  const status = document.createElement('p');
  status.className = 'corporate-actions-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;

  const applyFilter = () => {
    const selected = select.value;
    let visible = 0;
    [...list.children].forEach((item) => {
      const show = !selected || item.dataset.year === selected;
      item.hidden = !show;
      if (show) visible += 1;
    });
    status.hidden = visible > 0;
    status.textContent = visible ? '' : 'No corporate actions found.';
  };
  select.addEventListener('change', applyFilter);
  clearButton.addEventListener('click', () => {
    select.value = '';
    applyFilter();
    select.focus();
  });

  block.replaceChildren(heading, toolbar, list, status);
  if (!items.length && isEditor()) {
    const note = document.createElement('p');
    note.className = 'corporate-actions-empty';
    note.textContent = 'Corporate Actions: add Corporate Action items.';
    block.append(note);
  }
}
