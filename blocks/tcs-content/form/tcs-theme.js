/**
 * Form block, theme TCS (site; `themes/tcs/tcs.css`): the header from the form properties
 * (the Back pill, Form Title / Heading, Form Description), the dropdown's label as its first
 * option, the textarea counter, the site calendar of date fields and Send grey until every
 * required field is filled in. Runs after the form is rendered (form.js decorate) and after
 * Universal Editor updates it (scripts/form-editor-support.js).
 */
import { decorateCalendars } from './tcs-calendar.js';
import { entriesOf } from './tcs-entries.js';
import {
  indexFields, isSafeUrl, loadPlaceholders, localeRootOf, t, toPublishedPath,
} from './tcs-utils.js';

const ARROW_BACK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M13 8H3m4.5-4.5L3 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * True when the form shows the Back button: Back button (`backButtonOption`) Enabled (the
 * default) or Disabled; forms authored before read the on / off `backButton`.
 * @param {object} props Form properties
 * @returns {boolean}
 */
export function backButtonEnabled(props = {}) {
  const option = String(props.backButtonOption ?? '').trim().toLowerCase();
  if (option === 'disabled') return false;
  if (option === 'enabled') return true;
  if ('backButton' in props) return ![false, 'false', 'off', ''].includes(props.backButton);
  return true;
}

/**
 * The site's home page of a path: its locale root (`/en/`) or `/`.
 * @param {string} pathname
 * @returns {string}
 */
export function homeOf(pathname = '/') {
  return localeRootOf(pathname);
}

/**
 * Where Back goes without history: Back: page without history (`backUrl`, published path),
 * else the site's home page.
 * @param {object} props Form properties
 * @param {string} pathname The page's path
 * @returns {string}
 */
export function backHrefOf(props = {}, pathname = '/') {
  const url = toPublishedPath(String(props.backUrl ?? '').trim());
  return url && isSafeUrl(url, { links: true }) ? url : homeOf(pathname);
}

/**
 * True when every required, shown and enabled field outside Saved Entries is filled in.
 * @param {{ required: boolean, filled: boolean }[]} fields
 * @returns {boolean}
 */
export function isComplete(fields) {
  return fields.every((field) => !field.required || field.filled);
}

function buildHeader(block, formDef) {
  const props = formDef?.properties || {};
  const title = String(props.formHeading ?? '').trim();
  const description = String(props.formDescription ?? '').trim();
  const showBack = backButtonEnabled(props);
  if (!title && !description && !showBack) return null;
  const header = document.createElement('div');
  header.className = 'form-tcs-header';
  if (showBack) {
    const back = document.createElement('a');
    back.className = 'form-back';
    back.href = backHrefOf(props, window.location.pathname);
    back.innerHTML = ARROW_BACK; // static SVG only
    const label = document.createElement('span');
    label.textContent = t('back');
    back.append(label);
    back.addEventListener('click', (event) => {
      const { referrer } = document;
      const fromSite = referrer && new URL(referrer).origin === window.location.origin;
      if (fromSite && window.history.length > 1) {
        event.preventDefault();
        window.history.back();
      }
    });
    header.append(back);
  }
  if (title) {
    // the form's own title (re-rendered in Universal Editor) doesn't count as the page's h1
    const heading = document.createElement(document.querySelector('main h1:not(.form-title)') ? 'h2' : 'h1');
    heading.className = 'form-title';
    heading.textContent = title;
    header.append(heading);
  }
  if (description) {
    const text = document.createElement('p');
    text.className = 'form-description';
    text.textContent = description;
    header.append(text);
  }
  return header;
}

function labelAsFirstOption(form) {
  form.querySelectorAll('.drop-down-wrapper').forEach((wrapper) => {
    const select = wrapper.querySelector('select');
    const label = wrapper.querySelector(':scope > .field-label');
    if (!select || select.multiple || !label || select.querySelector('option[data-label-option]')) return;
    const placeholder = select.querySelector('option[value=""][disabled]');
    const option = placeholder || document.createElement('option');
    option.dataset.labelOption = 'true';
    if (!placeholder) {
      option.value = '';
      option.disabled = true;
      option.textContent = wrapper.dataset.required === 'true' ? `${label.textContent} *` : label.textContent;
      select.prepend(option);
      if (!select.querySelector('option[selected]')) {
        option.selected = true;
        select.value = '';
      }
    }
    label.classList.add('visually-hidden');
  });
}

function addCounters(form, fields) {
  form.querySelectorAll('textarea').forEach((textarea) => {
    const wrapper = textarea.closest('.field-wrapper');
    if (!wrapper || wrapper.querySelector('.field-counter')) return;
    // the forms block doesn't set a textarea's Maximum length: take it from the definition
    const authored = Number(fields.get(wrapper.dataset.id)?.maxLength);
    if (!(textarea.maxLength > 0) && authored > 0) textarea.maxLength = authored;
    const max = Number(textarea.maxLength);
    if (!(max > 0)) return;
    const counter = document.createElement('div');
    counter.className = 'field-counter';
    counter.id = `${textarea.id}-counter`;
    const visible = document.createElement('span');
    visible.setAttribute('aria-hidden', 'true');
    const spoken = document.createElement('span');
    spoken.className = 'visually-hidden';
    counter.append(visible, spoken);
    const update = () => {
      const count = textarea.value.length;
      visible.textContent = `${count}/${max}`;
      spoken.textContent = t('charactersLeft', { count: max - count });
    };
    update();
    textarea.insertAdjacentElement('afterend', counter);
    const describedBy = textarea.getAttribute('aria-describedby');
    textarea.setAttribute('aria-describedby', [describedBy, counter.id].filter(Boolean).join(' '));
    textarea.addEventListener('input', update);
    textarea.form?.addEventListener('reset', () => window.requestAnimationFrame(update));
  });
}

function requiredFields(form) {
  return [...form.querySelectorAll('.field-wrapper[data-required="true"]')]
    .filter((wrapper) => wrapper.dataset.visible !== 'false' && !wrapper.closest('.saved-entries-panel, [data-visible="false"]'))
    .map((wrapper) => {
      const controls = [...wrapper.querySelectorAll('input, select, textarea')].filter((control) => !control.disabled && control.type !== 'hidden');
      if (!controls.length) return { required: false, filled: true };
      const filled = controls.some((control) => {
        if (control.type === 'checkbox') return control.checked;
        return String(control.value ?? '').trim() !== '';
      });
      return { required: true, filled };
    });
}

function trackCompleteness(form) {
  const update = () => {
    const entriesOk = [...form.querySelectorAll('.saved-entries-panel')]
      .filter((panel) => panel.dataset.visible !== 'false')
      .every((panel) => entriesOf(panel).length >= Number(panel.dataset.minEntries ?? 1));
    form.classList.toggle('form-incomplete', !(isComplete(requiredFields(form)) && entriesOk));
  };
  ['input', 'change', 'form:entries', 'reset'].forEach((type) => form.addEventListener(type, () => window.requestAnimationFrame(update)));
  update();
}

/**
 * Applies the TCS theme to a rendered form block (no-op for other themes).
 * @param {HTMLElement} block The form block
 * @param {object} formDef The form definition
 */
export async function decorateTcsForm(block, formDef) {
  if (!block?.classList.contains('theme-tcs')) return;
  const form = block.querySelector('form');
  if (!form) return;
  await loadPlaceholders();
  if (block.querySelector('form') !== form) return; // replaced meanwhile (editor updates)
  form.parentElement.querySelectorAll(':scope > .form-tcs-header').forEach((header) => header.remove());
  const header = buildHeader(block, formDef);
  if (header) form.insertAdjacentElement('beforebegin', header);
  // the label sits on the value's line while the field is empty (tcs.css :placeholder-shown)
  const empty = ':not([placeholder], [type="checkbox"], [type="date"])';
  form.querySelectorAll(`.field-wrapper > :is(input, textarea)${empty}`)
    .forEach((control) => control.setAttribute('placeholder', ' '));
  labelAsFirstOption(form);
  addCounters(form, indexFields(formDef));
  decorateCalendars(form);
  if (!form.dataset.tcsComplete) {
    form.dataset.tcsComplete = 'true';
    trackCompleteness(form);
  }
}
