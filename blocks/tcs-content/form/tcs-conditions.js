/**
 * Form block, "Show only if dropdown value equals" (site; field property `dependsOn`, the
 * Contact Card's `showWhen`): a field is shown only while a dropdown or radio group of the form
 * has that value (its option text or value, upper / lower case ignored). A hidden field is
 * hidden for the rules engine too (`visible`: not required, not validated), its controls are
 * disabled and its data is not sent (tcs-submit.js). Conditions chain: the value of a hidden
 * dropdown doesn't count. A shown field right after the dropdown that shows it shares that
 * dropdown's row from 600px (the dropdown narrows to the columns the field leaves). In Universal
 * Editor every field stays shown.
 */
import {
  indexFields, inEditor, propOf, spanOfElement,
} from './tcs-utils.js';

const normalise = (value) => String(value ?? '').trim().toLowerCase();

/**
 * The condition of a field definition ('' when it has none).
 * @param {object} fd Field definition
 * @returns {string}
 */
export function conditionOf(fd) {
  const value = propOf(fd, 'dependsOn') || (fd?.[':type'] === 'contact-card' ? propOf(fd, 'showWhen') : '');
  return String(value ?? '').trim();
}

/**
 * True when a controller's selection matches a condition.
 * @param {string} condition The authored value
 * @param {{ values?: string[], texts?: string[] }} selection Selected option values and texts
 * @returns {boolean}
 */
export function matches(condition, selection) {
  const expected = normalise(condition);
  if (!expected) return true;
  return [...(selection?.values || []), ...(selection?.texts || [])]
    .some((item) => normalise(item) === expected);
}

/**
 * The ids of the conditional fields to show. Chains: starts with every conditional field hidden
 * and shows those a shown controller matches, until nothing changes.
 * @param {{ id: string, condition: string }[]} conditionals
 * @param {{ id: string, values: string[], texts: string[] }[]} controllers
 * @returns {Set<string>}
 */
export function resolveShown(conditionals, controllers) {
  const conditionalIds = new Set(conditionals.map((item) => item.id));
  const shown = new Set();
  const counts = (controller) => !conditionalIds.has(controller.id) || shown.has(controller.id);
  const showsNow = (item) => !shown.has(item.id) && controllers.some((controller) => (
    controller.id !== item.id && counts(controller) && matches(item.condition, controller)));
  let next = conditionals.filter(showsNow);
  while (next.length) {
    next.forEach((item) => shown.add(item.id));
    next = conditionals.filter(showsNow);
  }
  return shown;
}

/**
 * The span a dropdown keeps when the field it shows (fieldSpan columns) shares its row.
 * @param {number} dropdownSpan
 * @param {number} fieldSpan
 * @returns {number|null} The dropdown's span (unchanged when both fit, never below 1), or null
 * when the field is full width and goes on its own row
 */
export function sharedSpan(dropdownSpan, fieldSpan) {
  if (fieldSpan >= 12) return null;
  if (dropdownSpan + fieldSpan <= 12) return dropdownSpan;
  return Math.max(1, 12 - fieldSpan);
}

/** The span of a col-N class list (12 without one). */
export function spanOf(classNames) {
  const match = String(classNames ?? '').match(/(?:^|\s)col-(\d+)(?:\s|$)/);
  return match ? Number(match[1]) : 12;
}

function selectionOf(wrapper) {
  const select = wrapper.querySelector('select');
  if (select) {
    const options = [...select.selectedOptions].filter((option) => option.value !== '');
    return {
      values: options.map((option) => option.value),
      texts: options.map((option) => option.textContent),
    };
  }
  const checked = [...wrapper.querySelectorAll('input[type="radio"]:checked')];
  return {
    values: checked.map((input) => input.value),
    texts: checked.map((input) => input.closest('.radio-wrapper, label, div')?.textContent || ''),
  };
}

function controllersOf(form) {
  return [...form.querySelectorAll('.drop-down-wrapper[data-id], .radio-group-wrapper[data-id]')]
    .filter((wrapper) => wrapper.dataset.visible !== 'false' || wrapper.hasAttribute('data-condition-hidden'))
    .map((wrapper) => ({ id: wrapper.dataset.id, wrapper, ...selectionOf(wrapper) }));
}

async function modelOf(form) {
  try {
    const { getFormModel } = await import('./rules/index.js');
    return getFormModel(form.dataset.id);
  } catch (e) {
    return undefined;
  }
}

function setControlsDisabled(wrapper, hidden) {
  wrapper.querySelectorAll('input, select, textarea, button').forEach((control) => {
    if (hidden) {
      if (!control.hasAttribute('data-condition-disabled')) {
        control.dataset.conditionDisabled = control.disabled ? 'kept' : 'yes';
      }
      control.disabled = true;
    } else if (control.dataset.conditionDisabled) {
      control.disabled = control.dataset.conditionDisabled === 'kept';
      delete control.dataset.conditionDisabled;
    }
  });
}

function shareRow(wrapper, controller, shown) {
  const dropdown = controller?.wrapper;
  if (!dropdown) return;
  const span = sharedSpan(spanOfElement(dropdown), spanOfElement(wrapper));
  if (shown && span !== null && wrapper.previousElementSibling === dropdown) {
    dropdown.classList.add('form-shares-row');
    dropdown.style.setProperty('--form-shared-span', span);
  } else if (!shown && wrapper.previousElementSibling === dropdown) {
    dropdown.classList.remove('form-shares-row');
    dropdown.style.removeProperty('--form-shared-span');
  }
}

/**
 * Applies the Show only if conditions of a rendered form and keeps them up to date.
 * @param {HTMLFormElement} form The rendered form
 * @param {object} formDef Its definition
 */
export function applyConditions(form, formDef) {
  const index = indexFields(formDef);
  const conditionals = [...form.querySelectorAll('[data-id]')]
    .map((wrapper) => ({
      wrapper,
      id: wrapper.dataset.id,
      condition: conditionOf(index.get(wrapper.dataset.id)),
    }))
    .filter((item) => item.condition);
  if (!conditionals.length) return;
  if (inEditor(form)) {
    conditionals.forEach(({ wrapper, condition }) => { wrapper.dataset.dependsOn = condition; });
    return;
  }

  let attempts = 0;
  const evaluate = async () => {
    const controllers = controllersOf(form);
    const shown = resolveShown(conditionals, controllers);
    const model = await modelOf(form);
    conditionals.forEach(({ wrapper, id, condition }) => {
      const visible = shown.has(id);
      wrapper.toggleAttribute('data-condition-hidden', !visible);
      if (visible) {
        if (wrapper.dataset.visible === 'false') delete wrapper.dataset.visible;
      } else {
        wrapper.dataset.visible = 'false';
        wrapper.classList.remove('field-invalid');
      }
      setControlsDisabled(wrapper, !visible);
      const element = model?.getElement(id);
      if (element && element.visible !== visible) element.visible = visible;
      shareRow(wrapper, controllers.find((controller) => matches(condition, controller)
        || controller.wrapper === wrapper.previousElementSibling), visible);
    });
    // the rules engine restores the form after it is rendered: apply again once it's there
    if (!model && attempts < 25) {
      attempts += 1;
      window.setTimeout(evaluate, 200);
    }
  };
  form.addEventListener('change', (event) => {
    if (event.target.matches('select, input[type="radio"]')) evaluate();
  });
  evaluate();
}

/** The names of the fields Show only if hides now. */
export function hiddenNames(form) {
  return [...form.querySelectorAll('[data-condition-hidden]')]
    .flatMap((wrapper) => [...wrapper.querySelectorAll('[name]')].map((control) => control.name))
    .filter(Boolean);
}
