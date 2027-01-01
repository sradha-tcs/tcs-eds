/**
 * Form block, Submit URL (site; form property `submitUrl`): instead of the form's AEM submit
 * action (which needs the AEM publish host in code), a form with a Submit URL validates in the
 * browser and POSTs JSON `{ formTitle, data }` to it. Only https URLs and site paths are used.
 *
 * - data: the fields' values under their Names; fields hidden by the rules or by Show only if
 *   and unbound fields are left out; Saved Entries as a list under the panel's Name; a Score's
 *   unit as `{Name}Unit`.
 * - outcome: the thank-you message under the Submit button (the fields cleared), or the form's
 *   Redirect URL, or an error message under the Submit button with the values kept; and a
 *   bubbling `form:result` event on the block, `detail: { ok, reason }`. The AEM submit
 *   action's success (submit.js) shows its message the same way, instead of AEM's thank-you
 *   page.
 *   Field values never go to the console or to the event.
 */
import { DEFAULT_THANK_YOU_MESSAGE } from './constant.js';
import { hiddenNames } from './tcs-conditions.js';
import { entriesOf, minimumProblem } from './tcs-entries.js';
import { unitKey } from './tcs-score.js';
import {
  announce, formModelOf, inEditor, isAemThankYouPage, isSafeUrl, runValidators, safeFragment, t,
} from './tcs-utils.js';
import { updateOrCreateInvalidMsg } from './util.js';

const STATIC_TYPES = new Set(['button', 'plain-text', 'panel', 'form']);

/**
 * The title sent with the data: Form Title / Heading, else the form's title.
 * @param {object} formDef
 * @returns {string}
 */
export function formTitleOf(formDef) {
  const props = formDef?.properties || {};
  return String(props.formHeading || formDef?.title || formDef?.label?.value || props['jcr:title'] || '').trim();
}

/**
 * The Submit URL of a form, '' when none or when it isn't https or a site path.
 * @param {object} formDef
 * @returns {string}
 */
export function submitUrlOf(formDef) {
  const url = String(formDef?.properties?.submitUrl ?? '').trim();
  return isSafeUrl(url) ? url : '';
}

/**
 * The data of a form from its fields.
 * @param {{ name: string, value: *, visible?: boolean, unbound?: boolean, fieldType?: string,
 *   inEntries?: boolean, unit?: string }[]} fields
 * @returns {object}
 */
export function collectData(fields) {
  return fields.reduce((data, field) => {
    if (!field?.name || field.visible === false || field.unbound || field.inEntries
      || STATIC_TYPES.has(field.fieldType)) return data;
    data[field.name] = field.value ?? '';
    if (field.unit !== undefined) data[unitKey(field.name)] = field.unit;
    return data;
  }, {});
}

/**
 * The data without the given names (fields Show only if hides).
 * @param {object} data
 * @param {string[]} names
 * @returns {object}
 */
export function withoutHidden(data, names) {
  const hidden = new Set(names);
  return Object.fromEntries(Object.entries(data).filter(([name]) => !hidden.has(name)));
}

/**
 * The thank-you message as safe nodes (`safeFragment`), the default text when it's empty.
 * @param {string} html Authored or returned message
 * @returns {DocumentFragment|string}
 */
export function thankYouContent(html) {
  const content = safeFragment(html || '');
  return content.textContent.trim() ? content : DEFAULT_THANK_YOU_MESSAGE;
}

/**
 * Shows the outcome of a submit right under the form's Submit button (the earlier message
 * removed) and moves focus to it, so screen readers read it.
 * @param {HTMLFormElement} form
 * @param {boolean} ok
 * @param {Node|string} content Safe nodes or plain text
 * @returns {HTMLElement} The message
 */
export function showFormMessage(form, ok, content) {
  [...form.querySelectorAll('.form-message'), ...(form.parentElement?.querySelectorAll(':scope > .form-message') || [])]
    .forEach((old) => old.remove());
  const message = document.createElement('div');
  message.className = `form-message ${ok ? 'success-message' : 'error-message'}`;
  message.setAttribute('role', ok ? 'status' : 'alert');
  message.tabIndex = -1;
  if (typeof content === 'string') message.textContent = content;
  else message.append(content);
  const submit = form.querySelector('button[type="submit"]')?.closest('.field-wrapper');
  if (submit) submit.after(message);
  else form.append(message);
  message.focus({ preventScroll: true });
  message.scrollIntoView?.({ block: 'nearest' });
  return message;
}

/**
 * Shows the outcome of the AEM submit action (submit.js, rules/functions.js): they send
 * `form:thank-you` (`detail.message`) or `form:submit-error` to the form. The thank-you clears
 * the form. Once per form.
 * @param {HTMLFormElement} form
 */
export function showSubmitOutcomes(form) {
  if (!form || form.dataset.outcomes) return;
  form.dataset.outcomes = 'true';
  form.addEventListener('form:thank-you', (event) => {
    form.reset();
    showFormMessage(form, true, thankYouContent(form.dataset.thankYouMsg || event.detail?.message));
  });
  form.addEventListener('form:submit-error', () => showFormMessage(form, false, t('submitError')));
}

/** The request body. */
export function payloadOf(formTitle, data) {
  return { formTitle, data };
}

const wrapperOf = (form, id) => form.querySelector(`[data-id="${CSS.escape(id)}"]`);

function fieldsFromModel(form, model) {
  const fields = [];
  model.visit((field) => {
    if (field.isContainer) return;
    const wrapper = wrapperOf(form, field.id);
    fields.push({
      name: field.name,
      value: field.value,
      visible: field.visible,
      unbound: field.dataRef === null,
      fieldType: field.fieldType,
      inEntries: !!wrapper?.closest('.saved-entries-panel'),
      unit: wrapper?.querySelector('select.score-unit')?.value,
    });
  });
  return fields;
}

function fieldsFromDom(form) {
  return [...form.querySelectorAll('.field-wrapper[data-id]')]
    .filter((wrapper) => !wrapper.matches('fieldset.panel-wrapper'))
    .map((wrapper) => {
      const controls = [...wrapper.querySelectorAll('input, select:not(.score-unit), textarea')];
      const first = controls[0];
      let value = first?.value;
      if (first?.type === 'checkbox' && controls.length > 1) value = controls.filter((c) => c.checked).map((c) => c.value);
      else if (first?.type === 'checkbox') value = first.checked ? first.value : (first.dataset.uncheckedValue ?? '');
      return {
        name: wrapper.getAttribute('name') || first?.name,
        value,
        visible: wrapper.dataset.visible !== 'false' && !first?.disabled,
        fieldType: wrapper.matches('.button-wrapper') ? 'button' : 'field',
        inEntries: !!wrapper.closest('.saved-entries-panel'),
        unit: wrapper.querySelector('select.score-unit')?.value,
      };
    });
}

function savedEntriesData(form) {
  return Object.fromEntries([...form.querySelectorAll('.saved-entries-panel')]
    .filter((panel) => panel.dataset.visible !== 'false')
    .map((panel) => [panel.getAttribute('name') || panel.dataset.id, entriesOf(panel).map((entry) => entry.values)]));
}

/** Validates the form; shows the errors and focuses the first one. True when it can be sent. */
async function validate(form, model) {
  if (model) model.validate();
  await new Promise((resolve) => { window.setTimeout(resolve, 0); });
  // Saved Entries fields are checked by Save Details, hidden fields not at all
  form.querySelectorAll('.saved-entries-panel .field-invalid, [data-condition-hidden].field-invalid').forEach((wrapper) => {
    const control = wrapper.querySelector('input, select, textarea');
    control?.setCustomValidity?.('');
    if (control) updateOrCreateInvalidMsg(control, '');
  });
  let valid = runValidators(form);
  [...form.elements].forEach((control) => {
    if (control.closest('.saved-entries-panel') || control.disabled || !control.willValidate) return;
    if (!control.checkValidity()) {
      valid = false;
      if (!control.closest('.field-wrapper')?.classList.contains('field-invalid')) {
        updateOrCreateInvalidMsg(control, control.validationMessage);
      }
    }
  });
  if (form.querySelector('.field-invalid:not([data-condition-hidden], .saved-entries-panel .field-invalid)')) valid = false;
  form.querySelectorAll('.saved-entries-panel').forEach((panel) => {
    if (panel.dataset.visible === 'false') return;
    const problem = minimumProblem(entriesOf(panel).length, Number(panel.dataset.minEntries ?? 1));
    const message = panel.querySelector('.saved-entries-error');
    if (message) message.textContent = problem ? t(problem.key, { count: problem.count }) : '';
    panel.classList.toggle('saved-entries-invalid', !!problem);
    if (problem) valid = false;
  });
  if (!valid) {
    const first = form.querySelector('.field-invalid:not(.saved-entries-panel .field-invalid) :is(input, select, textarea):not(:disabled), .saved-entries-invalid .saved-entries-save');
    first?.focus();
    first?.scrollIntoView?.({ block: 'center' });
  }
  return valid;
}

function showResult(form, block, ok, reason) {
  block?.dispatchEvent(new CustomEvent('form:result', { bubbles: true, detail: ok ? { ok } : { ok, reason } }));
  if (!ok) {
    showFormMessage(form, false, t('submitError'));
    return;
  }
  const redirectUrl = form.dataset.redirectUrl || '';
  if (redirectUrl && isSafeUrl(redirectUrl) && !isAemThankYouPage(redirectUrl)) {
    window.location.assign(redirectUrl);
    return;
  }
  form.reset();
  showFormMessage(form, true, thankYouContent(form.dataset.thankYouMsg));
}

async function send(form, formDef, block, url) {
  if (form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  const submit = form.querySelector('button[type="submit"]');
  try {
    const model = await formModelOf(form);
    if (!(await validate(form, model))) return;
    if (submit) submit.disabled = true;
    const fields = model ? fieldsFromModel(form, model) : fieldsFromDom(form);
    const data = {
      ...withoutHidden(collectData(fields), hiddenNames(form)),
      ...savedEntriesData(form),
    };
    let ok = false;
    let reason = '';
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadOf(formTitleOf(formDef), data)),
      });
      ok = response.ok;
      if (!ok) reason = `http-${response.status}`;
    } catch (e) {
      reason = 'network';
    }
    showResult(form, block, ok, reason);
  } finally {
    form.dataset.submitting = 'false';
    if (submit) submit.disabled = false;
  }
}

/**
 * Sends a rendered form to its Submit URL (no-op without one). In Universal Editor's edit
 * mode a click sends nothing: checked on each click, as the editor's mode can change after
 * the form is rendered.
 * @param {HTMLFormElement} form The rendered form
 * @param {object} formDef Its definition
 * @param {HTMLElement} block The form block
 */
export function useSubmitUrl(form, formDef, block) {
  const url = submitUrlOf(formDef);
  if (!url && String(formDef?.properties?.submitUrl ?? '').trim()) {
    // the authored value isn't printed: only that it was left out
    // eslint-disable-next-line no-console
    console.warn('[form] Submit URL ignored: use an https URL or a site path');
  }
  if (!url || !form || form.dataset.submitUrl) return; // once per form
  form.dataset.submitUrl = url;
  const intercept = (event) => {
    const submitter = event.type === 'submit' ? event.submitter : event.target.closest?.('button[type="submit"]');
    if (event.type === 'click' && !submitter) return;
    if (inEditor(form)) return;
    // the forms runtime would send to the AEM submit action: stop it here (capture phase)
    event.preventDefault();
    event.stopImmediatePropagation();
    send(form, formDef, block, url).catch(() => announce(form, t('submitError')));
  };
  form.addEventListener('click', intercept, true);
  form.addEventListener('submit', intercept, true);
}
