/**
 * Form block (AEM Forms), site helpers shared by the tcs-*.js modules and the site
 * components: UI text with English fallbacks, safe URLs, published paths, the field index of a
 * form definition and the form models of the rules engine.
 *
 * Block-local on purpose: the repository has no shared placeholders or link utilities yet
 * (utilities.md); move them to a shared module when a second block needs them.
 */

/** English fallbacks of every UI text the site additions show (placeholders sheet keys). */
import { formModels } from './tcs-models.js';

export const FALLBACKS = {
  back: 'Back',
  charactersLeft: '{count} characters left',
  chooseDate: 'Choose a date',
  clearDate: 'Clear date',
  contactDetails: 'Contact details',
  dateAfterStart: 'Choose a date after {start}.',
  dateNotPast: 'Choose today or a later date.',
  dateUnavailable: 'Not available',
  deleteEntry: 'Delete entry {index}',
  entryDeleted: 'Entry deleted.',
  entrySaved: 'Entry saved.',
  fieldCgpa: 'Enter a CGPA from 0 to 10.',
  fieldPercentage: 'Enter a percentage from 0 to 100.',
  formUnit: 'Unit',
  nextMonth: 'Next month',
  opensInNewTab: '(opens in a new tab)',
  previousMonth: 'Previous month',
  repeaterMinimum: 'Save at least {count} entries.',
  saveDetails: 'Save Details',
  savedEntries: 'Saved entries',
  startDate: 'Start date',
  submitError: 'Something went wrong while sending the form. Please try again.',
  today: 'Today',
  yes: 'Yes',
};

let placeholders = {};
let placeholdersPromise;

/**
 * Fills {name} slots of a text.
 * @param {string} text Text with {name} slots
 * @param {object} [values] Slot values
 * @returns {string}
 */
export function fill(text, values = {}) {
  return String(text ?? '').replace(/\{(\w+)\}/g, (slot, name) => (name in values ? String(values[name]) : slot));
}

/**
 * The UI text of a key: the placeholders sheet's text, else the English fallback.
 * @param {string} key Placeholder key (FALLBACKS)
 * @param {object} [values] Slot values
 * @returns {string}
 */
export function t(key, values) {
  return fill(placeholders[key] || FALLBACKS[key] || key, values);
}

const MASTER_ROOTS = ['language-masters', 'design-block-masters'];
const LOCALE = /^[a-z]{2}(-[a-z]{2})?$/;

/**
 * The locale root of a page path: `/en/`, `/language-masters/en/` (and the design block
 * masters), else `/`.
 * @param {string} [pathname]
 * @returns {string}
 */
export function localeRootOf(pathname = '/') {
  const [first, second] = String(pathname).split('/').filter(Boolean);
  if (MASTER_ROOTS.includes(first) && second) return `/${first}/${second}/`;
  return first && LOCALE.test(first) ? `/${first}/` : '/';
}

/**
 * Reads the locale's placeholders sheet once (`<locale root>placeholders.json`, columns Key
 * and Text). A missing sheet keeps the English fallbacks. Never throws.
 * @returns {Promise<object>}
 */
export function loadPlaceholders() {
  if (!placeholdersPromise) {
    placeholdersPromise = fetch(`${localeRootOf(window.location.pathname)}placeholders.json`)
      .then((response) => (response.ok ? response.json() : { data: [] }))
      .then((json) => {
        (json?.data || []).forEach(({ Key, Text }) => {
          if (Key && Text) placeholders[Key] = Text;
        });
        return placeholders;
      })
      .catch(() => placeholders);
  }
  return placeholdersPromise;
}

/** For tests: replaces the loaded placeholders. */
export function setPlaceholders(values = {}) {
  placeholders = { ...values };
}

/**
 * True for an https URL or a site path (`/…`, not `//…`); with `links`, also http, mailto
 * and tel. Everything else (javascript:, data:, relative paths) is refused.
 * @param {string} url Authored URL
 * @param {{ links?: boolean }} [options]
 * @returns {boolean}
 */
export function isSafeUrl(url, { links = false } = {}) {
  const value = String(url ?? '').trim();
  // control characters and backslashes are dropped or turned into `/` by the URL parser,
  // so `/\t/evil.com` or `/\\evil.com` would leave the site (SEC-02)
  // eslint-disable-next-line no-control-regex
  if (!value || /[\u0000-\u001F\u007F\\]/.test(value)) return false;
  if (value.startsWith('/')) {
    try {
      const base = 'https://site.invalid';
      return new URL(value, base).origin === base;
    } catch (e) {
      return false;
    }
  }
  try {
    const { protocol } = new URL(value);
    if (protocol === 'https:') return true;
    return links && ['http:', 'mailto:', 'tel:'].includes(protocol);
  } catch (e) {
    return false;
  }
}

/**
 * The published path of an AEM page path, as paths.json maps it:
 * `/content/<site>/<country>/<locale>/rest.html` → `/<locale>/rest`;
 * `/content/<site>/language-masters/en/rest` → `/language-masters/en/rest`. Other values
 * (site paths, URLs) are returned unchanged.
 * @param {string} path Authored path
 * @returns {string}
 */
export function toPublishedPath(path) {
  const value = String(path ?? '').trim();
  const match = value.match(/^\/content\/[^/]+\/([^/]+)\/([^/?#]+)(\/[^?#]*)?([?#].*)?$/);
  if (!match || value.startsWith('/content/dam/')) return value;
  const [, root, locale, rest = '', suffix = ''] = match;
  const base = MASTER_ROOTS.includes(root) ? `/${root}/${locale}` : `/${locale.replace(/\.html$/, '')}`;
  const tail = rest.replace(/\.html$/, '');
  return `${base}${tail || '/'}${suffix}`;
}

/**
 * The tel: link of a phone number (digits, a leading +).
 * @param {string} phone Phone number as authored
 * @returns {string}
 */
export function telHref(phone) {
  const value = String(phone ?? '').trim();
  const digits = value.replace(/[^\d]/g, '');
  return digits ? `tel:${value.startsWith('+') ? '+' : ''}${digits}` : '';
}

/**
 * The items of a form definition container, in both shapes: `items` (runtime state) and
 * `:items` / `:itemsOrder` (the published form JSON).
 * @param {object} container Form or panel definition
 * @returns {object[]}
 */
export function itemsOf(container) {
  if (Array.isArray(container?.items)) return container.items;
  if (container?.[':itemsOrder'] && container[':items']) {
    return container[':itemsOrder'].map((key) => container[':items'][key]).filter(Boolean);
  }
  return [];
}

/**
 * Every field of a form definition by id (panels included).
 * @param {object} formDef Form definition
 * @param {Map<string, object>} [index]
 * @returns {Map<string, object>}
 */
export function indexFields(formDef, index = new Map()) {
  itemsOf(formDef).forEach((item) => {
    if (item?.id) index.set(item.id, item);
    if (itemsOf(item).length) indexFields(item, index);
  });
  return index;
}

/**
 * A site property of a field: its `properties` (custom properties of AEM Forms) or the field.
 * @param {object} fd Field definition
 * @param {string} name Property name
 * @returns {*}
 */
export function propOf(fd, name) {
  return fd?.properties?.[name] ?? fd?.[name];
}

/** The column span of a field wrapper (its col-N class), 12 when it has none. */
export function spanOfElement(element) {
  const match = [...(element?.classList || [])].find((name) => /^col-\d+$/.test(name));
  return match ? Number(match.slice(4)) : 12;
}

/**
 * True in Universal Editor's edit rendering of a form: the form block's own `edit-mode`
 * class (set before the form is attached to the page), else the editor's mode
 * (`window.currentMode`, scripts/form-editor-support.js), else the page's editor class. In
 * the editor's preview the form works as published, even while the page still has the
 * `adobe-ue-edit` class (it can change after the form is rendered for preview).
 * @param {Element} form The form, or an element inside it
 * @returns {boolean}
 */
export function inEditor(form) {
  if (form?.closest('.block')?.classList.contains('edit-mode') || form?.classList.contains('edit-mode')) return true;
  if (window.currentMode === 'preview') return false;
  return window.currentMode === 'edit' || document.documentElement.classList.contains('adobe-ue-edit');
}

/**
 * Adds the hidden "(opens in a new tab)" text to a link that opens a new tab, once.
 * @param {HTMLAnchorElement} link
 */
export function announceNewTab(link) {
  if (!link || link.querySelector('.form-new-tab')) return;
  const note = document.createElement('span');
  note.className = 'visually-hidden form-new-tab';
  note.textContent = ` ${t('opensInNewTab')}`;
  link.append(note);
}

/** A visually hidden live region of the form (polite), created once. */
export function liveRegion(form) {
  let region = form.parentElement?.querySelector(':scope > .form-live');
  if (!region) {
    region = document.createElement('div');
    region.className = 'visually-hidden form-live';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    form.insertAdjacentElement('afterend', region);
  }
  return region;
}

/** Announces a message in the form's live region. */
export function announce(form, message) {
  const region = liveRegion(form);
  region.textContent = '';
  window.setTimeout(() => { region.textContent = message; }, 50);
}

const validators = new WeakMap();

/**
 * Registers the site check of a field (Date input, Score): it shows its own message and
 * returns false when the field is invalid. Kept on the field's wrapper, so a field rendered
 * again (Universal Editor) replaces its check and a removed field takes it along.
 * @param {Element} wrapper The field wrapper
 * @param {() => boolean} check
 */
export function addValidator(wrapper, check) {
  if (wrapper) validators.set(wrapper, check);
}

/**
 * Runs the site checks of the fields of a form, except fields in Saved Entries (Save Details
 * checks them) and hidden fields. tcs-submit.js runs them before sending.
 * @param {HTMLFormElement} form
 * @returns {boolean} true when all pass
 */
export function runValidators(form) {
  return [...(form?.querySelectorAll('.field-wrapper') || [])]
    .filter((wrapper) => validators.has(wrapper)
      && !wrapper.closest('.saved-entries-panel, [data-condition-hidden], [data-visible="false"]'))
    .map((wrapper) => validators.get(wrapper)() !== false)
    .every(Boolean);
}

/**
 * The rules engine's model of a rendered form; null for sheet forms (no rules engine), before
 * the form has its id and until the engine has restored the form.
 * @param {HTMLFormElement} form
 * @returns {Promise<object|null>}
 */
export async function formModelOf(form) {
  if (!form?.dataset?.id || form.dataset.rules === 'false') return null;
  return formModels[form.dataset.id] || null;
}

/**
 * True for AEM's own thank-you page (`…/form.guideThankYouPage.html`), which the site shows
 * as a message under the Submit button instead of opening it.
 * @param {string} url
 * @returns {boolean}
 */
export function isAemThankYouPage(url) {
  return /\.guideThankYouPage\.html(?:[?#]|$)/i.test(String(url ?? '').trim());
}

const SAFE_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'b', 'p', 'i', 'em', 'strong', 'ul', 'li', 'ol', 'br', 'hr', 'u', 'sup', 'sub', 's']);

function cleanNode(node) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) return; // text
    if (child.nodeType !== 1 || ['script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'svg', 'math'].includes(child.localName)) {
      child.remove();
      return;
    }
    cleanNode(child);
    if (!SAFE_TAGS.has(child.localName)) {
      child.replaceWith(...child.childNodes);
      return;
    }
    const href = child.localName === 'a' ? child.getAttribute('href') : null;
    [...child.attributes].forEach(({ name }) => child.removeAttribute(name));
    if (href && isSafeUrl(href, { links: true })) child.setAttribute('href', href);
  });
}

/**
 * Authored rich text as safe nodes (SEC-01): only simple text tags are kept (headings, p, a,
 * lists, b / i / em / strong / u / s, sup / sub, br, hr), other elements give their text,
 * every attribute is removed except a safe link's href. Parsed in an inert document (nothing
 * runs or loads).
 * @param {string} html
 * @returns {DocumentFragment}
 */
export function safeFragment(html) {
  const doc = new DOMParser().parseFromString(`<body>${String(html ?? '')}</body>`, 'text/html');
  cleanNode(doc.body);
  const fragment = document.createDocumentFragment();
  fragment.append(...[...doc.body.childNodes].map((node) => document.importNode(node, true)));
  return fragment;
}
