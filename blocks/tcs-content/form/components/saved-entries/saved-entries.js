/**
 * Saved Entries (Save Details), a site component (Panel with `fd:viewType: saved-entries`,
 * properties `saveLabel`, `minEntries` default 1): the panel's fields are checked by Save
 * Details (not on submit), saved as a grey card above them (one column per value, a delete
 * button) and emptied. Save Details is ready (blue) only when every required field of the
 * panel is filled in with a valid value (tcs-entries.js). The entries are sent as a list under
 * the panel's Name, and the form can't be sent with fewer than Minimum entries (tcs-submit.js).
 */
import {
  entriesOf, entryReady, isFilled, minimumOf, setEntries,
} from '../../tcs-entries.js';
import { formatScore, unitKey } from '../../tcs-score.js';
import {
  announce, formModelOf, inEditor, propOf, t,
} from '../../tcs-utils.js';
import { defaultErrorMessages } from '../../constant.js';
import { updateOrCreateInvalidMsg } from '../../util.js';

const fieldsOf = (panel) => [...panel.querySelectorAll('.field-wrapper[data-id]')]
  .filter((wrapper) => wrapper !== panel && !wrapper.matches('.button-wrapper, .plain-text-wrapper, .panel-wrapper'));

function controlsOf(wrapper) {
  return [...wrapper.querySelectorAll('input, select:not(.score-unit), textarea')];
}

function readField(wrapper) {
  const controls = controlsOf(wrapper);
  const first = controls[0];
  const label = wrapper.querySelector('.field-label')?.textContent?.trim() || '';
  if (!first) return null;
  let value;
  let text;
  if (first.type === 'checkbox') {
    const checked = controls.filter((control) => control.checked);
    value = controls.length > 1 ? checked.map((c) => c.value) : (checked[0]?.value ?? '');
    text = checked.map((control) => control.closest('.checkbox-wrapper')?.textContent?.trim() || control.value).join(', ');
  } else if (first.tagName === 'SELECT') {
    value = first.value;
    text = first.selectedOptions[0]?.value ? first.selectedOptions[0].textContent : '';
  } else {
    value = first.value;
    text = first.value;
  }
  const unit = wrapper.querySelector('select.score-unit')?.value;
  if (unit !== undefined && isFilled(value)) text = formatScore(value, unit);
  const required = wrapper.dataset.entryRequired === 'true';
  const valid = controls.every((control) => control.validity.valid) && !wrapper.classList.contains('field-invalid');
  return {
    wrapper,
    controls,
    name: (wrapper.matches('fieldset') && wrapper.getAttribute('name')) || first.name,
    label,
    value,
    text,
    unit,
    required,
    valid,
  };
}

function clearField({ controls }) {
  controls.forEach((control) => {
    if (control.type === 'checkbox') control.checked = false;
    else control.value = '';
    control.dispatchEvent(new Event('change', { bubbles: true }));
    control.setCustomValidity?.('');
    updateOrCreateInvalidMsg(control, '');
  });
}

async function releaseRequired(panel, form) {
  // the panel's fields are required for Save Details only, not for the form's submit
  const ids = fieldsOf(panel).filter((wrapper) => wrapper.dataset.entryRequired === 'true').map((wrapper) => wrapper.dataset.id);
  for (let attempt = 0; attempt < 25; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const model = await formModelOf(form);
    if (form?.dataset?.rules === 'false') return; // sheet forms have no rules engine
    if (model) {
      ids.forEach((id) => {
        const element = model.getElement(id);
        if (element) element.required = false;
      });
      return;
    }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { window.setTimeout(resolve, 200); });
  }
}

/**
 * @param {HTMLFieldSetElement} panel The panel wrapper
 * @param {object} fd The panel definition
 */
export default function decorate(panel, fd) {
  if (panel.classList.contains('saved-entries-panel')) return panel;
  panel.classList.add('saved-entries-panel');
  panel.dataset.minEntries = minimumOf(fd);
  fieldsOf(panel).forEach((wrapper) => {
    if (wrapper.dataset.required === 'true') wrapper.dataset.entryRequired = 'true';
    controlsOf(wrapper).forEach((control) => {
      if (control.required) {
        control.required = false;
        control.dataset.entryRequired = 'true';
        // still required to save an entry: tell assistive technology (not the browser's check)
        control.setAttribute('aria-required', 'true');
      }
    });
  });

  const list = document.createElement('div');
  list.className = 'saved-entries-list';
  list.setAttribute('role', 'list');
  list.setAttribute('aria-label', t('savedEntries'));
  const legend = panel.querySelector(':scope > legend');
  if (legend) legend.insertAdjacentElement('afterend', list);
  else panel.prepend(list);

  const actions = document.createElement('div');
  actions.className = 'saved-entries-actions';
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'button saved-entries-save';
  save.textContent = String(propOf(fd, 'saveLabel') ?? '').trim() || t('saveDetails');
  const error = document.createElement('p');
  error.className = 'saved-entries-error';
  error.id = `${panel.dataset.id}-entries-error`;
  error.setAttribute('aria-live', 'polite');
  save.setAttribute('aria-describedby', error.id);
  actions.append(save, error);
  panel.append(actions);
  if (inEditor(panel)) {
    save.disabled = true;
    return panel;
  }

  const form = () => panel.closest('form');
  const notify = () => form()?.dispatchEvent(new CustomEvent('form:entries', { bubbles: true }));
  const refreshReady = () => {
    const fields = fieldsOf(panel).map(readField).filter(Boolean);
    save.classList.toggle('is-ready', entryReady(fields));
  };

  const render = () => {
    list.replaceChildren(...entriesOf(panel).map((entry, index) => {
      const card = document.createElement('div');
      card.className = 'saved-entry';
      card.setAttribute('role', 'listitem');
      const values = document.createElement('ul');
      values.className = 'saved-entry-values';
      entry.display.forEach(({ label, text }) => {
        const item = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'visually-hidden';
        name.textContent = `${label}: `;
        item.append(name, document.createTextNode(text));
        values.append(item);
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-entry-delete';
      remove.setAttribute('aria-label', t('deleteEntry', { index: index + 1 }));
      remove.addEventListener('click', () => {
        const entries = entriesOf(panel).filter((item) => item !== entry);
        setEntries(panel, entries);
        render();
        notify();
        announce(form(), t('entryDeleted'));
        (list.querySelectorAll('.saved-entry-delete')[Math.min(index, entries.length - 1)] || save).focus();
      });
      card.append(values, remove);
      return card;
    }));
  };

  save.addEventListener('click', () => {
    const fields = fieldsOf(panel).map(readField).filter(Boolean)
      .filter((field) => !field.wrapper.closest('[data-condition-hidden]'));
    if (!entryReady(fields)) {
      const invalid = fields
        .filter((field) => !field.valid || (field.required && !isFilled(field.value)));
      invalid.forEach((field) => {
        const control = field.controls[0];
        const message = control.validationMessage
          || field.wrapper.dataset.requiredErrorMessage || defaultErrorMessages.required;
        updateOrCreateInvalidMsg(control, message);
      });
      invalid[0]?.controls[0]?.focus();
      return;
    }
    const values = {};
    fields.forEach((field) => {
      values[field.name] = field.value;
      if (field.unit !== undefined) values[unitKey(field.name)] = field.unit;
    });
    const display = fields
      .filter((field) => isFilled(field.value))
      .map(({ label, text }) => ({ label, text }));
    setEntries(panel, [...entriesOf(panel), { values, display }]);
    fields.forEach(clearField);
    render();
    error.textContent = '';
    panel.classList.remove('saved-entries-invalid');
    refreshReady();
    notify();
    announce(form(), t('entrySaved'));
    fields[0]?.controls[0]?.focus();
  });
  panel.addEventListener('input', refreshReady);
  panel.addEventListener('change', refreshReady);
  window.requestAnimationFrame(() => {
    refreshReady();
    releaseRequired(panel, form());
    // the form is cleared after a successful submit: so are its entries
    form()?.addEventListener('reset', () => {
      setEntries(panel, []);
      render();
      refreshReady();
      notify();
    });
  });
  return panel;
}
