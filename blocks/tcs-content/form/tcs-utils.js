/**
 * Form block (AEM Forms), site helpers shared by the tcs-*.js modules and the site
 * components: UI text with English fallbacks, safe URLs, published paths, the field index of a
 * form definition and the form models of the rules engine.
 *
 * Block-local on purpose: the repository has no shared placeholders or link utilities yet
 * (utilities.md); move them to a shared module when a second block needs them.
 */

/** English fallbacks of every UI text the site additions show (placeholders sheet keys). */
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

/**
 * Reads the locale's placeholders sheet once (`/<locale>/placeholders.json`, columns Key and
 * Text). A missing sheet keeps the English fallbacks. Never throws.
 * @returns {Promise<object>}
 */
export function loadPlaceholders() {
  if (!placeholdersPromise) {
    const locale = window.location.pathname.split('/').filter(Boolean)[0];
    const url = locale && /^[a-z]{2}(-[a-z]{2})?$/.test(locale) ? `/${locale}/placeholders.json` : '/placeholders.json';
    placeholdersPromise = fetch(url)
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
  if (!value) return false;
  if (value.startsWith('/')) return !value.startsWith('//') && !value.startsWith('/\\');
  try {
    const { protocol } = new URL(value);
    if (protocol === 'https:') return true;
    return links && ['http:', 'mailto:', 'tel:'].includes(protocol);
  } catch (e) {
    return false;
  }
}

const MASTER_ROOTS = ['language-masters', 'design-block-masters'];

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

/** True in Universal Editor's edit rendering of a form. */
export function inEditor(form) {
  return !!form?.closest('.block')?.classList.contains('edit-mode')
    || form?.classList.contains('edit-mode')
    || document.documentElement.classList.contains('adobe-ue-edit');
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
 * Registers a site check of a form (Date Range, Score): it shows its own message and returns
 * false when the field is invalid. tcs-submit.js runs every check before sending.
 * @param {HTMLFormElement} form
 * @param {() => boolean} check
 */
export function addValidator(form, check) {
  if (!form) return;
  if (!validators.has(form)) validators.set(form, []);
  validators.get(form).push(check);
}

/** Runs every site check of a form; true when all pass. */
export function runValidators(form) {
  return (validators.get(form) || []).map((check) => check() !== false).every(Boolean);
}
