import { toClassName } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  initialIndex, isActive, nextTabIndex, resolveConfig, uniqueId,
} from './panel-block-config.js';

/*
 * Panel Block: Panel Items shown as tabs or as an accordion (one open at a time).
 *
 * Content contract (container block, _panel-block.json):
 *   single-cell rows   the block's fields: Label, Panel Type, Orientation
 *   multi-cell rows    one Panel Item each: Title | Description | Active Panel
 * Every row is optional; missing values fall back to Tabs, Horizontal, no label.
 * Without JavaScript the authored text stays readable in source order.
 *
 * Decorated markup
 *   Tabs        div.panel-block-tablist[role=tablist] > button.panel-block-tab[role=tab]
 *               div.panel-block-panels > div.panel-block-panel[role=tabpanel]
 *                 > p.panel-block-description
 *   Accordion   details.panel-block-item[name] > summary.panel-block-summary
 *               + div.panel-block-body > p.panel-block-description
 * Block classes: the Panel Type (tabs | accordion; the older value "accordian" is read
 * as accordion) and, for tabs, the Orientation
 * (horizontal | vertical).
 *
 * Panel IDs: made from the Title, unique on the page. A link to #id selects the tab
 * or opens the accordion item.
 * Universal Editor: a Panel Item's instrumentation is on the element that holds its
 * Description (the tab panel, or the details), so the content tree and edits match the
 * item; selecting an item shows it, and an edit keeps the item shown.
 * Runs once per element (loadBlock status guard).
 */

/** Hidden panels stay searchable with Find in page where the browser supports it. */
const UNTIL_FOUND = typeof HTMLElement !== 'undefined' && 'onbeforematch' in HTMLElement.prototype;
/** Label of a Panel Item without a Title, shown only in Universal Editor so it can be selected. */
const UNTITLED = 'Untitled Panel Item';
let groupCount = 0;
let hashListening = false;
let selectListening = false;

/**
 * A text label from the title cell.
 * @param {Element} cell The authored title cell
 * @param {string} className
 * @param {boolean} [instrumented] Keep the cell's editor instrumentation (text and its
 *   paragraph). Only where the label is inside the item's element: a tab button is not
 *   (the panel is), so its Title is edited in the properties panel.
 * @returns {HTMLSpanElement}
 */
function labelFrom(cell, className, instrumented = true) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = cell.textContent.trim() || UNTITLED;
  if (instrumented) {
    moveInstrumentation(cell, span);
    const paragraph = cell.querySelector(':scope > p');
    if (paragraph) moveInstrumentation(paragraph, span);
  }
  return span;
}

/**
 * Universal Editor, tabs only: the Title's instrumentation inside the tab panel, which is
 * the Panel Item there. The visible title is in the tab list, outside the item, so without
 * this the content tree shows no Title under the item. Visually hidden (global
 * .visually-hidden) and hidden from screen readers: the tab already shows the title.
 * @param {Element} cell The authored title cell
 * @returns {HTMLSpanElement|null} null outside the editor
 */
function editorTitleFrom(cell) {
  if (!isEditor()) return null;
  const span = labelFrom(cell, 'panel-block-editor-title visually-hidden');
  span.setAttribute('aria-hidden', 'true');
  return span;
}

/**
 * The item's Description as a paragraph, keeping the cell's editor instrumentation.
 * An empty Description gives no paragraph, except in the editor.
 * @param {Element} [cell] The authored Description cell
 * @returns {HTMLParagraphElement|null}
 */
function descriptionFrom(cell) {
  const text = cell?.textContent.trim() ?? '';
  if (!cell || (!text && !isEditor())) return null;
  const p = document.createElement('p');
  p.className = 'panel-block-description';
  p.textContent = text;
  moveInstrumentation(cell, p);
  const paragraph = cell.querySelector(':scope > p');
  if (paragraph) moveInstrumentation(paragraph, p);
  return p;
}

/**
 * The block's settings and Panel Items, with unique panel IDs.
 * @param {Element} block
 * @returns {{ config: object, items: object[] }}
 */
function readBlock(block) {
  const rows = [...block.children];
  const config = resolveConfig(rows
    .filter((row) => row.children.length === 1)
    .map((row) => row.textContent));
  const used = new Set();
  // Universal Editor decorates the updated block while its old copy is still on the
  // page: IDs inside that copy (same editor resource) don't count, so they stay the same.
  const resource = block.dataset.aueResource;
  const onPage = (id) => {
    const element = document.getElementById(id);
    return !!element
      && !(resource && element.closest('.panel-block')?.dataset.aueResource === resource);
  };
  const isTaken = (id) => used.has(id) || used.has(`${id}-tab`) || onPage(id) || onPage(`${id}-tab`);

  // in the editor an item without a Title (e.g. just added) stays, so the author can select it
  const keepUntitled = isEditor();
  const items = rows.filter((row) => row.children.length > 1).flatMap((row) => {
    const [titleCell, descriptionCell, activeCell] = row.children;
    if (!titleCell.textContent.trim() && !keepUntitled) {
      // eslint-disable-next-line no-console
      console.warn('[panel-block] a Panel Item without a Title is not shown.');
      return [];
    }
    const id = uniqueId(toClassName(titleCell.textContent) || 'panel', isTaken);
    used.add(id);
    used.add(`${id}-tab`);
    return [{
      row, titleCell, descriptionCell, id, active: isActive(activeCell?.textContent),
    }];
  });
  return { config, items };
}

/**
 * Shows or hides a tab panel. A panel with hidden="until-found" keeps its own box
 * (only its content is hidden), so a hidden panel also loses its tabindex (no Tab-key
 * stop) and gets aria-hidden (screen readers don't find empty panels); Find in page
 * still reaches it.
 * @param {Element} panel
 * @param {boolean} visible
 */
function setPanelVisible(panel, visible) {
  if (visible) {
    panel.removeAttribute('hidden');
    panel.removeAttribute('aria-hidden');
    panel.tabIndex = 0;
    return;
  }
  panel.setAttribute('hidden', UNTIL_FOUND ? 'until-found' : '');
  panel.setAttribute('aria-hidden', 'true');
  panel.removeAttribute('tabindex');
}

/**
 * Shows one tab panel and hides the others; only the selected tab is a Tab-key stop.
 * @param {Element} block
 * @param {number} index
 * @param {boolean} [focus] Move focus to the tab
 */
function selectTab(block, index, focus = false) {
  const tabs = block.querySelectorAll(':scope > .panel-block-tablist > [role="tab"]');
  const panels = block.querySelectorAll(':scope > .panel-block-panels > [role="tabpanel"]');
  tabs.forEach((tab, i) => {
    const selected = i === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  });
  panels.forEach((panel, i) => setPanelVisible(panel, i === index));
}

/**
 * Tab list events (one delegated listener each): click and arrow/Home/End keys select
 * a tab; Find in page revealing a hidden panel selects its tab.
 * @param {Element} block
 * @param {Element} tablist
 * @param {Element} panels
 * @param {string} orientation "horizontal" or "vertical"
 */
function bindTabEvents(block, tablist, panels, orientation) {
  const tabs = () => [...tablist.children];
  tablist.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) selectTab(block, tabs().indexOf(tab));
  });
  tablist.addEventListener('keydown', (event) => {
    const current = tabs().indexOf(event.target.closest('[role="tab"]'));
    if (current < 0) return;
    const next = nextTabIndex(event.key, current, tabs().length, orientation);
    if (next < 0) return;
    event.preventDefault();
    selectTab(block, next, true);
  });
  panels.addEventListener('beforematch', (event) => {
    const index = [...panels.children].indexOf(event.target.closest('[role="tabpanel"]'));
    if (index >= 0) selectTab(block, index);
  });
}

/**
 * Builds the tab list and panels (WAI-ARIA tabs pattern, automatic activation).
 * @param {Element} block
 * @param {object[]} items
 * @param {{ label: string, orientation: string }} config
 * @param {number} selected The index of the tab shown first
 * @returns {Element[]} The new children of the block
 */
function buildTabs(block, items, { label, orientation }, selected) {
  const tablist = document.createElement('div');
  tablist.className = 'panel-block-tablist';
  tablist.setAttribute('role', 'tablist');
  if (label) tablist.setAttribute('aria-label', label);
  if (orientation === 'vertical') tablist.setAttribute('aria-orientation', 'vertical');
  const panels = document.createElement('div');
  panels.className = 'panel-block-panels';

  items.forEach((item, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'panel-block-tab';
    tab.id = `${item.id}-tab`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', item.id);
    tab.setAttribute('aria-selected', String(i === selected));
    tab.tabIndex = i === selected ? 0 : -1;
    tab.append(labelFrom(item.titleCell, 'panel-block-tab-label', false));
    tablist.append(tab);

    // the panel is the item in the editor: it holds the Description, so edits of it
    // are saved to this Panel Item and the content tree shows it under the item
    const panel = document.createElement('div');
    panel.className = 'panel-block-panel';
    panel.id = item.id;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    moveInstrumentation(item.row, panel);
    const editorTitle = editorTitleFrom(item.titleCell);
    const description = descriptionFrom(item.descriptionCell);
    panel.append(...[editorTitle, description].filter(Boolean));
    setPanelVisible(panel, i === selected);
    panels.append(panel);
  });

  bindTabEvents(block, tablist, panels, orientation);
  return [tablist, panels];
}

/**
 * Builds the accordion: native disclosures in one exclusive group.
 * @param {Element} block
 * @param {object[]} items
 * @param {number} opened The index of the item open first
 * @returns {Element[]} The new children of the block
 */
function buildAccordion(block, items, opened) {
  groupCount += 1;
  const group = `panel-block-${groupCount}`;
  const details = items.map((item, i) => {
    const disclosure = document.createElement('details');
    disclosure.className = 'panel-block-item';
    disclosure.id = item.id;
    disclosure.name = group;
    disclosure.open = i === opened;
    const summary = document.createElement('summary');
    summary.className = 'panel-block-summary';
    summary.append(labelFrom(item.titleCell, 'panel-block-summary-label'));
    const body = document.createElement('div');
    body.className = 'panel-block-body';
    const description = descriptionFrom(item.descriptionCell);
    if (description) body.append(description);
    disclosure.append(summary, body);
    moveInstrumentation(item.row, disclosure);
    return disclosure;
  });

  // one open at a time, also where <details name> isn't supported ("toggle" doesn't bubble)
  block.addEventListener('toggle', (event) => {
    if (!event.target.open || !event.target.matches?.('.panel-block-item')) return;
    details.forEach((disclosure) => {
      if (disclosure !== event.target && disclosure.open) disclosure.open = false;
    });
  }, true);
  return details;
}

/**
 * Shows a Panel Item: selects its tab or opens its accordion item.
 * @param {Element} target A tab panel or an accordion item of a Panel Block
 * @returns {Element|null} The element to scroll to, or null when target is neither
 */
function showItem(target) {
  const block = target.closest('.panel-block');
  if (!block) return null;
  if (target.matches('.panel-block-item')) {
    target.open = true;
    return target;
  }
  if (target.matches('[role="tabpanel"]')) {
    selectTab(block, [...target.parentElement.children].indexOf(target));
    return block;
  }
  return null;
}

/**
 * Selects the tab or opens the accordion item the URL hash names, if it is in a Panel Block.
 */
function showFromHash() {
  let id = '';
  try {
    id = decodeURIComponent(window.location.hash.slice(1));
  } catch (error) {
    return;
  }
  const target = id && document.getElementById(id);
  if (target) showItem(target)?.scrollIntoView();
}

/**
 * Universal Editor: selecting a Panel Item (canvas or content tree) shows its tab or
 * opens it, so a hidden item can be seen and edited.
 * @param {CustomEvent} event aue:ui-select
 */
function showSelected(event) {
  const resource = event.detail?.resource;
  if (!resource) return;
  const element = document.querySelector(`[data-aue-resource="${CSS.escape(resource)}"]`);
  const item = element?.closest('.panel-block-panel, .panel-block-item');
  if (item) showItem(item);
}

/**
 * Universal Editor decorates an edited block while its old copy is still on the page:
 * the editor resource of the Panel Item shown there, so the new copy shows the same one.
 * @param {Element} block
 * @returns {string} The resource, or '' outside the editor or when none is shown
 */
function shownBefore(block) {
  const { aueResource } = block.dataset;
  if (!aueResource) return '';
  const old = [...document.querySelectorAll('.panel-block')]
    .find((other) => other !== block && other.dataset.aueResource === aueResource);
  const shown = old?.querySelector(':scope > .panel-block-panels > .panel-block-panel:not([hidden]), :scope > .panel-block-item[open]');
  return shown?.dataset.aueResource ?? '';
}

/**
 * The page-wide listeners, added once for all Panel Blocks: #id links, and in
 * Universal Editor the selection of a Panel Item.
 */
function listenOnce() {
  if (!hashListening) {
    hashListening = true;
    window.addEventListener('hashchange', showFromHash);
  }
  if (!selectListening && isEditor()) {
    selectListening = true;
    // capture: also reached when the editor dispatches the event on main
    document.addEventListener('aue:ui-select', showSelected, true);
  }
}

/**
 * An editor-only hint for a Panel Block without Panel Items.
 * @returns {HTMLParagraphElement}
 */
function emptyHint() {
  const p = document.createElement('p');
  p.className = 'panel-block-hint';
  p.textContent = 'Add Panel Items to this Panel Block.';
  return p;
}

/**
 * Decorates the Panel Block as tabs or an accordion.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const { config, items } = readBlock(block);
  block.classList.add(config.variant);
  if (config.variant === 'tabs') block.classList.add(config.orientation);

  if (!items.length) {
    block.replaceChildren(emptyHint());
    return;
  }

  // after an edit in Universal Editor, keep showing the item the author was on
  const kept = shownBefore(block);
  const keptIndex = kept ? items.findIndex((item) => item.row.dataset.aueResource === kept) : -1;
  const index = keptIndex >= 0 ? keptIndex : initialIndex(items, window.location.hash.slice(1));
  block.replaceChildren(...(config.variant === 'accordion'
    ? buildAccordion(block, items, index)
    : buildTabs(block, items, config, index)));
  listenOnce();
}
